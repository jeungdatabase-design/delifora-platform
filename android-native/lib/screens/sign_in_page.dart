// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';
import '../auth/neon_auth_service.dart';

const _navy=Color(0xFF142D45);

class SignInPage extends StatefulWidget {
  const SignInPage({super.key,required this.onSignedIn});
  final ValueChanged<Map<String,dynamic>> onSignedIn;
  @override State<SignInPage> createState()=>_SignInPageState();
}
class _SignInPageState extends State<SignInPage>{
  final _formKey=GlobalKey<FormState>();
  final _name=TextEditingController(),_email=TextEditingController(),_password=TextEditingController(),_organization=TextEditingController();
  final _auth=NeonAuthService();
  bool _busy=false,_obscure=true,_register=false;
  String _type='madrasah';
  String? _error;
  @override void dispose(){_name.dispose();_email.dispose();_password.dispose();_organization.dispose();_auth.dispose();super.dispose();}

  Future<void> _submit() async {
    if(!_formKey.currentState!.validate())return;
    setState(()=>_busy=true);setState(()=>_error=null);
    try{
      final session=_register
        ? await _auth.signUp(name:_name.text,email:_email.text,password:_password.text,organizationName:_organization.text,institutionType:_type)
        : await _auth.signIn(email:_email.text,password:_password.text);
      if(mounted)widget.onSignedIn(session);
    }on AuthException catch(e){if(mounted)setState(()=>_error=e.message);}
    catch(_){if(mounted)setState(()=>_error='Koneksi belum berhasil. Periksa jaringan lalu coba lagi.');}
    finally{if(mounted)setState(()=>_busy=false);}
  }

  InputDecoration _dec(String hint,IconData icon)=>InputDecoration(hintText:hint,prefixIcon:Icon(icon,color:_navy),filled:true,fillColor:Colors.white,
    border:OutlineInputBorder(borderRadius:BorderRadius.circular(14),borderSide:const BorderSide(color:Color(0xFFE2E7EC))),
    enabledBorder:OutlineInputBorder(borderRadius:BorderRadius.circular(14),borderSide:const BorderSide(color:Color(0xFFE2E7EC))),
    focusedBorder:OutlineInputBorder(borderRadius:BorderRadius.circular(14),borderSide:const BorderSide(color:_navy,width:1.5)));

  Widget _field(String label,TextEditingController controller,String hint,IconData icon,{bool secret=false,TextInputType keyboard=TextInputType.text}){
    return Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
      Text(label,style:const TextStyle(color:_navy,fontWeight:FontWeight.w700)),const SizedBox(height:7),
      TextFormField(controller:controller,keyboardType:keyboard,autocorrect:false,obscureText:secret&&_obscure,
        decoration:_dec(hint,icon).copyWith(suffixIcon:secret?IconButton(onPressed:()=>setState(()=>_obscure=!_obscure),icon:Icon(_obscure?Icons.visibility_outlined:Icons.visibility_off_outlined)):null),
        validator:(v){if(v==null||v.trim().isEmpty)return '$label wajib diisi.';if(keyboard==TextInputType.emailAddress&&!v.contains('@'))return 'Email tidak valid.';if(secret&&v.length<8)return 'Kata sandi minimal 8 karakter.';return null;})
    ]);
  }

  @override Widget build(BuildContext context)=>Scaffold(backgroundColor:const Color(0xFFF7F8FA),body:SafeArea(child:Center(child:SingleChildScrollView(padding:const EdgeInsets.all(24),child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:440),child:Form(key:_formKey,child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
    Center(child:Container(width:76,height:76,alignment:Alignment.center,decoration:BoxDecoration(color:_navy,borderRadius:BorderRadius.circular(23)),child:const Text('d',style:TextStyle(color:Colors.white,fontSize:48,fontWeight:FontWeight.w800)))),
    const SizedBox(height:22),
    Text(_register?'Buat akun Delifora':'Selamat datang kembali',textAlign:TextAlign.center,style:const TextStyle(color:_navy,fontSize:25,fontWeight:FontWeight.w800)),
    const SizedBox(height:8),
    Text(_register?'Daftar dan buat ruang kerja lembaga Anda.':'Masuk untuk melanjutkan ke ruang kerja lembaga Anda.',textAlign:TextAlign.center,style:const TextStyle(color:Colors.black54,height:1.5)),
    const SizedBox(height:28),
    if(_register)...[
      _field('Nama lengkap',_name,'Nama Anda',Icons.person_outline),
      const SizedBox(height:16),
      _field('Nama lembaga',_organization,'Nama sekolah / madrasah',Icons.school_outlined),
      const SizedBox(height:16),
      const Text('Jenis lembaga',style:TextStyle(color:_navy,fontWeight:FontWeight.w700)),
      const SizedBox(height:7),
      DropdownButtonFormField<String>(value:_type,decoration:_dec('Pilih jenis lembaga',Icons.apartment_outlined),items:const [
        DropdownMenuItem(value:'madrasah',child:Text('Madrasah')),
        DropdownMenuItem(value:'school',child:Text('Sekolah')),
        DropdownMenuItem(value:'course',child:Text('Kursus / Lembaga belajar')),
        DropdownMenuItem(value:'other',child:Text('Lainnya')),
      ],onChanged:(v){if(v!=null)setState(()=>_type=v);}),
      const SizedBox(height:16),
    ],
    _field('Email',_email,'Masukkan email',Icons.email_outlined,keyboard:TextInputType.emailAddress),
    const SizedBox(height:16),
    _field('Kata sandi',_password,'Minimal 8 karakter',Icons.lock_outline,secret:true),
    if(_error!=null)...[const SizedBox(height:14),Container(padding:const EdgeInsets.all(12),decoration:BoxDecoration(color:const Color(0xFFFFEEEE),borderRadius:BorderRadius.circular(12)),child:Text(_error!,style:const TextStyle(color:Color(0xFF9C2E2E),height:1.4)))],
    const SizedBox(height:22),
    FilledButton(onPressed:_busy?null:_submit,style:FilledButton.styleFrom(backgroundColor:_navy,foregroundColor:Colors.white,minimumSize:const Size.fromHeight(54),shape:RoundedRectangleBorder(borderRadius:BorderRadius.circular(15))),
      child:_busy?const SizedBox(width:22,height:22,child:CircularProgressIndicator(strokeWidth:2,color:Colors.white)):Text(_register?'Daftar dan Buat Lembaga':'Masuk ke Delifora',style:const TextStyle(fontWeight:FontWeight.w700))),
    const SizedBox(height:12),
    TextButton(onPressed:_busy?null:(){setState((){_register=!_register;_error=null;});},child:Text(_register?'Sudah punya akun? Masuk':'Belum punya akun? Daftar sekarang',style:const TextStyle(color:_navy,fontWeight:FontWeight.w700))),
    const SizedBox(height:8),
    const Text('Gunakan akun yang sama dengan Delifora versi web.',textAlign:TextAlign.center,style:TextStyle(color:Colors.black45,fontSize:12)),
  ])))))));
}
