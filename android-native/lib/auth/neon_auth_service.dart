import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

class NeonAuthService {
  NeonAuthService({http.Client? client}) : _client = client ?? http.Client();
  static const authBaseUrl = String.fromEnvironment('DELIFORA_AUTH_BASE_URL',
    defaultValue: 'https://ep-sparkling-snow-bi9exh4i.neonauth.c-5.ap-southeast-1.aws.neon.tech/delifora/auth');
  static const appBaseUrl = String.fromEnvironment('DELIFORA_API_BASE_URL',
    defaultValue: 'https://delifora-native-staging-git-feat-android-native-flutter-gofa1.vercel.app');
  static const _authOrigin = 'https://delifora-platform.vercel.app';
  static const _cookieStorageKey = 'delifora_neon_session_cookie';
  static const _tokenStorageKey = 'delifora_neon_access_token';
  static const _sessionStorageKey = 'delifora_neon_user_session';
  final http.Client _client;
  final FlutterSecureStorage _storage = const FlutterSecureStorage();
  Map<String,String> get _authHeaders => {'Accept':'application/json','Origin':_authOrigin,'Referer':'$_authOrigin/'};

  Future<Map<String,dynamic>> signIn({required String email,required String password}) async {
    final response=await _client.post(Uri.parse('$authBaseUrl/sign-in/email'),
      headers:{..._authHeaders,'Content-Type':'application/json'},
      body:jsonEncode({'email':email.trim(),'password':password,'rememberMe':true}));
    if(response.statusCode<200||response.statusCode>=300) throw AuthException(_messageFrom(response));
    final cookie=_cookieFrom(response);
    if(cookie==null||cookie.isEmpty) throw const AuthException('Login diproses, tetapi sesi Neon Auth tidak diterima.');
    await _storage.write(key:_cookieStorageKey,value:cookie);
    try {
      final token=await _getSessionJwt(cookie);
      await _storage.write(key:_tokenStorageKey,value:token);
      final platform=await loadPlatformSession(token);
      if(platform==null||platform['authenticated']!=true) throw const AuthException('Sesi akun belum dapat diverifikasi oleh server Delifora.');
      final body=_decodeMap(response.body);
      final data=body?['data'] is Map<String,dynamic>?body!['data'] as Map<String,dynamic>:body;
      final user=data?['user'] is Map<String,dynamic>?data!['user'] as Map<String,dynamic>:platform['user'];
      final result=<String,dynamic>{'user':user,'platform':platform};
      await _storage.write(key:_sessionStorageKey,value:jsonEncode(result)); return result;
    } catch (_) { await _clearLocalSession(); rethrow; }
  }

  Future<Map<String,dynamic>> signUp({required String name,required String email,required String password,required String organizationName,required String institutionType}) async {
    final response=await _client.post(Uri.parse('$authBaseUrl/sign-up/email'),
      headers:{..._authHeaders,'Content-Type':'application/json'},
      body:jsonEncode({'name':name.trim(),'email':email.trim(),'password':password,'rememberMe':true}));
    if(response.statusCode<200||response.statusCode>=300) throw AuthException(_messageFrom(response));
    final cookie=_cookieFrom(response);
    if(cookie==null||cookie.isEmpty) throw const AuthException('Akun dibuat, tetapi sesi otomatis tidak diterima. Silakan masuk.');
    await _storage.write(key:_cookieStorageKey,value:cookie);
    try {
      final token=await _getSessionJwt(cookie);
      await _storage.write(key:_tokenStorageKey,value:token);
      final create=await _client.post(Uri.parse('$appBaseUrl/api/mobile/onboarding/organization'),
        headers:{'Accept':'application/json','Content-Type':'application/json','Authorization':'Bearer $token'},
        body:jsonEncode({'name':organizationName.trim(),'institutionType':institutionType}));
      if(create.statusCode<200||create.statusCode>=300) {
        final error=_decodeMap(create.body)?['error'];
        throw AuthException(error is String?error:'Akun dibuat, tetapi lembaga belum berhasil disiapkan.');
      }
      final platform=await loadPlatformSession(token);
      if(platform==null||platform['authenticated']!=true) throw const AuthException('Akun dibuat, tetapi data lembaga belum dapat dimuat.');
      final body=_decodeMap(response.body);
      final data=body?['data'] is Map<String,dynamic>?body!['data'] as Map<String,dynamic>:body;
      final result=<String,dynamic>{'user':data?['user']??platform['user'],'platform':platform};
      await _storage.write(key:_sessionStorageKey,value:jsonEncode(result)); return result;
    } catch (_) { await _clearLocalSession(); rethrow; }
  }

  Future<Map<String,dynamic>?> restoreSession() async {
    final cookie=await _storage.read(key:_cookieStorageKey); if(cookie==null||cookie.isEmpty)return null;
    try {
      final token=await _getSessionJwt(cookie); await _storage.write(key:_tokenStorageKey,value:token);
      final platform=await loadPlatformSession(token);
      if(platform==null||platform['authenticated']!=true){await _clearLocalSession();return null;}
      final saved=_decodeMap(await _storage.read(key:_sessionStorageKey)??'');
      final result={'user':saved?['user']??platform['user'],'platform':platform};
      await _storage.write(key:_sessionStorageKey,value:jsonEncode(result));return result;
    } catch(_){await _clearLocalSession();return null;}
  }

  Future<String> _getSessionJwt(String cookie) async {
    final response=await _client.get(Uri.parse('$authBaseUrl/get-session'),headers:{..._authHeaders,'Cookie':cookie});
    if(response.statusCode==401||response.statusCode==403)throw const AuthException('Sesi login sudah berakhir. Silakan masuk lagi.');
    if(response.statusCode<200||response.statusCode>=300)throw const AuthException('Token sesi belum dapat diperoleh dari Neon Auth.');
    final token=_header(response,'set-auth-jwt');
    if(token==null||token.isEmpty)throw const AuthException('Neon Auth belum mengirim JWT sesi. Pastikan plugin JWT aktif.');
    return token;
  }

  Future<Map<String,dynamic>?> loadPlatformSession(String token) async {
    final response=await _client.get(Uri.parse('$appBaseUrl/api/mobile/session'),headers:{'Accept':'application/json','Authorization':'Bearer $token'});
    if(response.statusCode==401||response.statusCode==403)return null;
    if(response.statusCode<200||response.statusCode>=300){
      final message=_decodeMap(response.body)?['error'];
      throw AuthException(message is String?message:'Data lembaga belum dapat dimuat (${response.statusCode}).');
    }
    return _decodeMap(response.body);
  }

  Future<void> signOut() async {
    final cookie=await _storage.read(key:_cookieStorageKey);
    if(cookie!=null&&cookie.isNotEmpty){try{await _client.post(Uri.parse('$authBaseUrl/sign-out'),headers:{..._authHeaders,'Content-Type':'application/json','Cookie':cookie},body:'{}');}catch(_){}}
    await _clearLocalSession();
  }
  String? _cookieFrom(http.Response response){
    final raw=_header(response,'set-cookie');if(raw==null||raw.isEmpty)return null;
    final segments=raw.split(RegExp(r',\s*(?=[^;,\s]+=)'));final pairs=<String>[];
    for(final segment in segments){final pair=segment.split(';').first.trim();if(pair.contains('='))pairs.add(pair);}
    return pairs.isEmpty?null:pairs.join('; ');
  }
  String? _header(http.Response response,String name){for(final entry in response.headers.entries){if(entry.key.toLowerCase()==name.toLowerCase())return entry.value.trim();}return null;}
  Future<void> _clearLocalSession() async {await _storage.delete(key:_cookieStorageKey);await _storage.delete(key:_tokenStorageKey);await _storage.delete(key:_sessionStorageKey);}
  Map<String,dynamic>? _decodeMap(String value){try{final decoded=jsonDecode(value);return decoded is Map<String,dynamic>?decoded:null;}catch(_){return null;}}
  String _messageFrom(http.Response response){
    final body=_decodeMap(response.body);final message=body?['message']??body?['error'];
    if(message is String&&message.isNotEmpty)return message;
    if(response.statusCode==401||response.statusCode==403)return 'Email atau kata sandi tidak sesuai.';
    if(response.statusCode==409)return 'Email tersebut sudah terdaftar. Silakan masuk.';
    return 'Permintaan belum berhasil (${response.statusCode}). Periksa koneksi lalu coba lagi.';
  }
  void dispose()=>_client.close();
}
class AuthException implements Exception {const AuthException(this.message);final String message;@override String toString()=>message;}
