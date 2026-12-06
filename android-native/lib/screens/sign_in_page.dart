// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';

import '../auth/neon_auth_service.dart';

const _navy = Color(0xFF142D45);

class SignInPage extends StatefulWidget {
  const SignInPage({super.key, required this.onSignedIn});
  final ValueChanged<Map<String, dynamic>> onSignedIn;

  @override
  State<SignInPage> createState() => _SignInPageState();
}

class _SignInPageState extends State<SignInPage> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _auth = NeonAuthService();
  bool _busy = false;
  bool _obscure = true;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _auth.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() { _busy = true; _error = null; });
    try {
      final session = await _auth.signIn(
        email: _email.text,
        password: _password.text,
      );
      if (mounted) widget.onSignedIn(session);
    } on AuthException catch (error) {
      if (mounted) {
        setState(() => _error = error.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _error =
            'Koneksi belum berhasil. Coba beberapa saat lagi.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF7F8FA),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Center(
                      child: Container(
                        width: 76, height: 76,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _navy,
                          borderRadius: BorderRadius.circular(23),
                        ),
                        child: const Text('d', style: TextStyle(
                          color: Colors.white, fontSize: 48,
                          fontWeight: FontWeight.w800)),
                      ),
                    ),
                    const SizedBox(height: 22),
                    const Text('Selamat datang kembali',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: _navy, fontSize: 25,
                        fontWeight: FontWeight.w800)),
                    const SizedBox(height: 8),
                    const Text(
                      'Masuk untuk melanjutkan ke ruang kerja lembaga Anda.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.black54, height: 1.5)),
                    const SizedBox(height: 32),
                    const Text('Email', style: TextStyle(
                      color: _navy, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 8),
                    TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      textInputAction: TextInputAction.next,
                      autocorrect: false,
                      decoration: _decoration('Masukkan email terdaftar',
                        Icons.email_outlined),
                      validator: (value) => value == null ||
                        !value.contains('@')
                          ? 'Masukkan alamat email yang valid.' : null,
                    ),
                    const SizedBox(height: 18),
                    const Text('Kata sandi', style: TextStyle(
                      color: _navy, fontWeight: FontWeight.w700)),
                    const SizedBox(height: 8),
                    TextFormField(
                      controller: _password,
                      obscureText: _obscure,
                      textInputAction: TextInputAction.done,
                      onFieldSubmitted: (_) => _submit(),
                      decoration: _decoration('Masukkan kata sandi',
                        Icons.lock_outline).copyWith(
                          suffixIcon: IconButton(
                            onPressed: () => setState(() => _obscure = !_obscure),
                            icon: Icon(_obscure ? Icons.visibility_outlined :
                              Icons.visibility_off_outlined),
                          ),
                        ),
                      validator: (value) => value == null || value.isEmpty
                        ? 'Kata sandi wajib diisi.' : null,
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFEEEE),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(_error!, style: const TextStyle(
                          color: Color(0xFF9C2E2E), height: 1.4)),
                      ),
                    ],
                    const SizedBox(height: 24),
                    FilledButton(
                      onPressed: _busy ? null : _submit,
                      style: FilledButton.styleFrom(
                        backgroundColor: _navy,
                        foregroundColor: Colors.white,
                        minimumSize: const Size.fromHeight(54),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(15)),
                      ),
                      child: _busy
                        ? const SizedBox(width: 22, height: 22,
                          child: CircularProgressIndicator(
                            strokeWidth: 2, color: Colors.white))
                        : const Text('Masuk ke Delifora',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                    ),
                    const SizedBox(height: 18),
                    const Text(
                      'Gunakan akun yang sama dengan Delifora versi web.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: Colors.black45, fontSize: 12)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  InputDecoration _decoration(String hint, IconData icon) => InputDecoration(
    hintText: hint,
    prefixIcon: Icon(icon, color: _navy),
    filled: true,
    fillColor: Colors.white,
    border: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: Color(0xFFE2E7EC))),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: Color(0xFFE2E7EC))),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: _navy, width: 1.5)),
  );
}
