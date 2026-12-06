import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class NeonAuthService {
  NeonAuthService({http.Client? client}) : _client = client ?? http.Client();

  // Nilai bawaan selalu mengarah ke lingkungan staging. Untuk rilis resmi,
  // URL dapat diganti melalui --dart-define tanpa mengubah kode aplikasi.
  static const authBaseUrl = String.fromEnvironment(
    'DELIFORA_AUTH_BASE_URL',
    defaultValue:
        'https://ep-dawn-thunder-bin4wvbz.neonauth.c-5.ap-southeast-1.aws.neon.tech/delifora/auth',
  );
  static const appBaseUrl = String.fromEnvironment(
    'DELIFORA_API_BASE_URL',
    defaultValue: 'https://delifora-native-staging-gofa1.vercel.app',
  );
  static const tokenStorageKey = 'delifora_neon_access_token';
  static const sessionStorageKey = 'delifora_neon_user_session';

  final http.Client _client;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  Future<Map<String, dynamic>> signIn({
    required String email,
    required String password,
  }) async {
    final response = await _client.post(
      Uri.parse('$authBaseUrl/sign-in/email'),
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Origin': appBaseUrl,
        'Referer': '$appBaseUrl/',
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

    final body = _decodeMap(response.body);
    final data = body?['data'] is Map<String, dynamic>
        ? body!['data'] as Map<String, dynamic>
        : body;
    final session = data?['session'] is Map<String, dynamic>
        ? data!['session'] as Map<String, dynamic>
        : null;
    final token = _firstString([
      session?['access_token'],
      session?['accessToken'],
      data?['access_token'],
      data?['accessToken'],
      body?['access_token'],
      body?['accessToken'],
    ]);
    if (token == null) {
      throw const AuthException(
        'Login diterima, tetapi JWT sesi tidak ditemukan pada respons Neon Auth.',
      );
    }

    await _storage.write(key: tokenStorageKey, value: token);
    try {
      final platform = await loadPlatformSession(token);
      if (platform == null || platform['authenticated'] != true) {
        await _clearLocalSession();
        throw const AuthException(
          'Token akun belum dapat diverifikasi oleh server Delifora.',
        );
      }

      final user = data?['user'] is Map<String, dynamic>
          ? data!['user'] as Map<String, dynamic>
          : body?['user'];
      final result = <String, dynamic>{
        'user': user is Map<String, dynamic> ? user : platform['user'],
        'platform': platform,
      };
      await _storage.write(
        key: sessionStorageKey,
        value: jsonEncode(result),
      );
      return result;
    } catch (_) {
      await _clearLocalSession();
      rethrow;
    }
  }

  Future<Map<String, dynamic>?> restoreSession() async {
    final token = await _storage.read(key: tokenStorageKey);
    if (token == null || token.isEmpty) return null;
    try {
      final platform = await loadPlatformSession(token);
      if (platform == null || platform['authenticated'] != true) {
        await _clearLocalSession();
        return null;
      }
      final saved = _decodeMap(
        await _storage.read(key: sessionStorageKey) ?? '',
      );
      return {
        'user': saved?['user'] ?? platform['user'],
        'platform': platform,
      };
    } catch (_) {
      await _clearLocalSession();
      return null;
    }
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
    final token = await _storage.read(key: tokenStorageKey);
    if (token != null && token.isNotEmpty) {
      try {
        await _client.post(
          Uri.parse('$authBaseUrl/sign-out'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
            'Origin': appBaseUrl,
          },
          body: '{}',
        );
      } catch (_) {
        // Kredensial lokal tetap dihapus saat perangkat offline.
      }
    }
    await _clearLocalSession();
  }

  Future<void> _clearLocalSession() async {
    await _storage.delete(key: tokenStorageKey);
    await _storage.delete(key: sessionStorageKey);
  }

  Map<String, dynamic>? _decodeMap(String value) {
    try {
      final decoded = jsonDecode(value);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  String? _firstString(List<Object?> values) {
    for (final value in values) {
      if (value is String && value.isNotEmpty) return value;
    }
    return null;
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
