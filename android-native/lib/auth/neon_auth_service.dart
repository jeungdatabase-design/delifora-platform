import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class NeonAuthService {
  NeonAuthService({http.Client? client}) : _client = client ?? http.Client();

  static const authBaseUrl =
      'https://ep-royal-meadow-bi1uvlw1.neonauth.c-5.ap-southeast-1.aws.neon.tech/delifora/auth';
  static const appBaseUrl = 'https://delifora-platform.vercel.app';
  static const cookieStorageKey = 'neon_auth_session_cookie';
  static const cookieName = '__Secure-neon-auth.session_token';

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

    final cookiePair = _extractSessionCookie(response.headers['set-cookie']) ??
        _cookieFromResponseBody(response.body);
    if (cookiePair == null) {
      throw const AuthException(
        'Login diterima, tetapi sesi aman tidak ditemukan. Silakan coba lagi.',
      );
    }

    await _storage.write(key: cookieStorageKey, value: cookiePair);
    final session = await getSession();
    if (session == null) {
      await _storage.delete(key: cookieStorageKey);
      throw const AuthException('Sesi tidak dapat diverifikasi. Silakan masuk lagi.');
    }
    final platform = await loadPlatformSession();
    if (platform == null || platform['authenticated'] != true) {
      await _storage.delete(key: cookieStorageKey);
      throw const AuthException(
        'Login berhasil, tetapi server Delifora belum menerima sesi perangkat ini.',
      );
    }
    return {...session, 'platform': platform};
  }

  Future<Map<String, dynamic>?> restoreSession() async {
    final cookie = await _storage.read(key: cookieStorageKey);
    if (cookie == null || cookie.isEmpty) return null;
    try {
      final session = await getSession();
      if (session == null) return null;
      final platform = await loadPlatformSession();
      if (platform == null || platform['authenticated'] != true) return null;
      return {...session, 'platform': platform};
    } catch (_) {
      await _storage.delete(key: cookieStorageKey);
      return null;
    }
  }

  Future<Map<String, dynamic>?> getSession() async {
    final cookie = await _storage.read(key: cookieStorageKey);
    if (cookie == null || cookie.isEmpty) return null;
    final response = await _client.get(
      Uri.parse('$authBaseUrl/get-session'),
      headers: {
        'Accept': 'application/json',
        'Cookie': cookie,
        'Origin': appBaseUrl,
      },
    );
    if (response.statusCode == 401 || response.statusCode == 403) return null;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw const AuthException('Belum dapat memeriksa sesi akun.');
    }
    final decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic> || decoded['user'] == null) return null;
    return decoded;
  }

  Future<Map<String, dynamic>?> loadPlatformSession() async {
    final cookie = await _storage.read(key: cookieStorageKey);
    if (cookie == null || cookie.isEmpty) return null;
    final response = await _client.get(
      Uri.parse('$appBaseUrl/api/platform/session'),
      headers: {'Accept': 'application/json', 'Cookie': cookie},
    );
    if (response.statusCode == 401) return null;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw const AuthException('Akun masuk, tetapi data lembaga belum dapat dimuat.');
    }
    final decoded = jsonDecode(response.body);
    return decoded is Map<String, dynamic> ? decoded : null;
  }

  Future<void> signOut() async {
    final cookie = await _storage.read(key: cookieStorageKey);
    if (cookie != null && cookie.isNotEmpty) {
      try {
        await _client.post(
          Uri.parse('$authBaseUrl/sign-out'),
          headers: {
            'Content-Type': 'application/json',
            'Cookie': cookie,
            'Origin': appBaseUrl,
          },
          body: '{}',
        );
      } catch (_) {
        // Always clear local credentials, even if the network is unavailable.
      }
    }
    await _storage.delete(key: cookieStorageKey);
  }

  String? _cookieFromResponseBody(String body) {
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map<String, dynamic>) {
        final token = decoded['token'];
        if (token is String && token.isNotEmpty) return '$cookieName=$token';
      }
    } catch (_) {
      // The response may not contain JSON.
    }
    return null;
  }

  String? _extractSessionCookie(String? header) {
    if (header == null) return null;
    final parts = header.split(RegExp(r',(?=\s*[^;,]+=)'));
    for (final part in parts) {
      final pair = part.split(';').first.trim();
      if (pair.startsWith('$cookieName=')) return pair;
    }
    return null;
  }

  String _messageFrom(http.Response response) {
    try {
      final body = jsonDecode(response.body);
      if (body is Map<String, dynamic>) {
        final message = body['message'] ?? body['error'];
        if (message is String && message.isNotEmpty) return message;
      }
    } catch (_) {
      // Fall through to a friendly error.
    }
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
