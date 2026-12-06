import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class NeonAuthService {
  NeonAuthService({http.Client? client}) : _client = client ?? http.Client();

  // Rilis native memakai endpoint Neon Auth dan API Delifora produksi.
  static const authBaseUrl = String.fromEnvironment(
    'DELIFORA_AUTH_BASE_URL',
    defaultValue:
        'https://ep-sparkling-snow-bi9exh4i.neonauth.c-5.ap-southeast-1.aws.neon.tech/delifora/auth',
  );
  static const appBaseUrl = String.fromEnvironment(
    'DELIFORA_API_BASE_URL',
    defaultValue: 'https://delifora-platform.vercel.app',
  );

  static const _cookieStorageKey = 'delifora_neon_session_cookie';
  static const _tokenStorageKey = 'delifora_neon_access_token';
  static const _sessionStorageKey = 'delifora_neon_user_session';

  final http.Client _client;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  Map<String, String> get _authHeaders => {
        'Accept': 'application/json',
        'Origin': appBaseUrl,
        'Referer': '$appBaseUrl/',
      };

  Future<Map<String, dynamic>> signIn({
    required String email,
    required String password,
  }) async {
    final response = await _client.post(
      Uri.parse('$authBaseUrl/sign-in/email'),
      headers: {
        ..._authHeaders,
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'email': email.trim(),
        'password': password,
        'rememberMe': true,
      }),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw AuthException(_messageFrom(response));
    }

    // Managed Neon Auth returns a Better Auth session cookie. It does not
    // guarantee an access_token in the JSON sign-in response.
    final cookie = _cookieFrom(response);
    if (cookie == null || cookie.isEmpty) {
      throw const AuthException(
        'Login berhasil diproses, tetapi cookie sesi Neon Auth tidak diterima.',
      );
    }
    await _storage.write(key: _cookieStorageKey, value: cookie);

    try {
      final token = await _getSessionJwt(cookie);
      await _storage.write(key: _tokenStorageKey, value: token);

      final platform = await loadPlatformSession(token);
      if (platform == null || platform['authenticated'] != true) {
        throw const AuthException(
          'Sesi akun belum dapat diverifikasi oleh server Delifora.',
        );
      }

      final body = _decodeMap(response.body);
      final data = body?['data'] is Map<String, dynamic>
          ? body!['data'] as Map<String, dynamic>
          : body;
      final user = data?['user'] is Map<String, dynamic>
          ? data!['user'] as Map<String, dynamic>
          : platform['user'];
      final result = <String, dynamic>{
        'user': user,
        'platform': platform,
      };
      await _storage.write(
        key: _sessionStorageKey,
        value: jsonEncode(result),
      );
      return result;
    } catch (_) {
      await _clearLocalSession();
      rethrow;
    }
  }

  Future<Map<String, dynamic>?> restoreSession() async {
    final cookie = await _storage.read(key: _cookieStorageKey);
    if (cookie == null || cookie.isEmpty) return null;

    try {
      // Neon session JWTs are short-lived. Refresh it from the persistent
      // session cookie each time the app starts.
      final token = await _getSessionJwt(cookie);
      await _storage.write(key: _tokenStorageKey, value: token);
      final platform = await loadPlatformSession(token);
      if (platform == null || platform['authenticated'] != true) {
        await _clearLocalSession();
        return null;
      }

      final saved = _decodeMap(
        await _storage.read(key: _sessionStorageKey) ?? '',
      );
      final result = {
        'user': saved?['user'] ?? platform['user'],
        'platform': platform,
      };
      await _storage.write(
        key: _sessionStorageKey,
        value: jsonEncode(result),
      );
      return result;
    } catch (_) {
      await _clearLocalSession();
      return null;
    }
  }

  Future<String> _getSessionJwt(String cookie) async {
    final response = await _client.get(
      Uri.parse('$authBaseUrl/get-session'),
      headers: {
        ..._authHeaders,
        'Cookie': cookie,
      },
    );
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const AuthException('Sesi login sudah berakhir. Silakan masuk lagi.');
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw const AuthException('Token sesi belum dapat diperoleh dari Neon Auth.');
    }

    final token = _header(response, 'set-auth-jwt');
    if (token == null || token.isEmpty) {
      throw const AuthException(
        'Neon Auth belum mengirim JWT sesi. Pastikan plugin JWT aktif pada layanan autentikasi.',
      );
    }
    return token;
  }

  Future<Map<String, dynamic>?> loadPlatformSession(String token) async {
    final response = await _client.get(
      Uri.parse('$appBaseUrl/api/mobile/session'),
      headers: {
        'Accept': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );
    if (response.statusCode == 401 || response.statusCode == 403) return null;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw const AuthException('Data lembaga belum dapat dimuat.');
    }
    return _decodeMap(response.body);
  }

  Future<void> signOut() async {
    final cookie = await _storage.read(key: _cookieStorageKey);
    if (cookie != null && cookie.isNotEmpty) {
      try {
        await _client.post(
          Uri.parse('$authBaseUrl/sign-out'),
          headers: {
            ..._authHeaders,
            'Content-Type': 'application/json',
            'Cookie': cookie,
          },
          body: '{}',
        );
      } catch (_) {
        // Sesi lokal tetap dihapus saat perangkat offline.
      }
    }
    await _clearLocalSession();
  }

  String? _cookieFrom(http.Response response) {
    final raw = _header(response, 'set-cookie');
    if (raw == null || raw.isEmpty) return null;

    // A response may contain more than one Set-Cookie value. Keep only each
    // cookie's name/value pair; attributes such as Path and HttpOnly are not
    // sent back in the Cookie request header.
    final segments = raw.split(RegExp(r',\s*(?=[^;,\s]+=)'));
    final pairs = <String>[];
    for (final segment in segments) {
      final pair = segment.split(';').first.trim();
      if (pair.contains('=')) pairs.add(pair);
    }
    return pairs.isEmpty ? null : pairs.join('; ');
  }

  String? _header(http.Response response, String name) {
    for (final entry in response.headers.entries) {
      if (entry.key.toLowerCase() == name.toLowerCase()) {
        return entry.value.trim();
      }
    }
    return null;
  }

  Future<void> _clearLocalSession() async {
    await _storage.delete(key: _cookieStorageKey);
    await _storage.delete(key: _tokenStorageKey);
    await _storage.delete(key: _sessionStorageKey);
  }

  Map<String, dynamic>? _decodeMap(String value) {
    try {
      final decoded = jsonDecode(value);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  String _messageFrom(http.Response response) {
    final body = _decodeMap(response.body);
    final message = body?['message'] ?? body?['error'];
    if (message is String && message.isNotEmpty) return message;
    if (response.statusCode == 401 || response.statusCode == 403) {
      return 'Email atau kata sandi tidak sesuai.';
    }
    return 'Login belum berhasil. Periksa koneksi lalu coba lagi.';
  }

  void dispose() => _client.close();
}

class AuthException implements Exception {
  const AuthException(this.message);
  final String message;

  @override
  String toString() => message;
}
