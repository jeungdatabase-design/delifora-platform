// ignore_for_file: deprecated_member_use

import 'package:flutter/material.dart';

import 'auth/neon_auth_service.dart';
import 'screens/sign_in_page.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const DeliforaApp());
}

const _navy = Color(0xFF142D45);
const _paper = Color(0xFFF7F8FA);

class DeliforaApp extends StatefulWidget {
  const DeliforaApp({super.key});

  @override
  State<DeliforaApp> createState() => _DeliforaAppState();
}

class _DeliforaAppState extends State<DeliforaApp> {
  final NeonAuthService _auth = NeonAuthService();
  Map<String, dynamic>? _session;
  bool _checkingSession = true;

  @override
  void initState() {
    super.initState();
    _restoreSession();
  }

  Future<void> _restoreSession() async {
    final session = await _auth.restoreSession();
    if (!mounted) return;
    setState(() {
      _session = session;
      _checkingSession = false;
    });
  }

  @override
  void dispose() {
    _auth.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Delifora',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: _paper,
        colorScheme: ColorScheme.fromSeed(seedColor: _navy, primary: _navy),
        cardTheme: CardThemeData(
          color: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
            side: const BorderSide(color: Color(0xFFE9EDF1)),
          ),
        ),
      ),
      home: _checkingSession
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : _session == null
              ? SignInPage(
                  onSignedIn: (session) => setState(() => _session = session),
                )
              : NativeHomePage(
                  userEmail: (_session!['user'] as Map?)?['email'] as String?,
                  memberships: ((_session!['platform'] as Map?)?['memberships'] as List?)?.cast<Map<String, dynamic>>() ?? const [],
                  onSignOut: () async {
                    await _auth.signOut();
                    if (mounted) setState(() => _session = null);
                  },
                ),
    );
  }
}

class NativeHomePage extends StatefulWidget {
  const NativeHomePage({super.key, this.userEmail, this.memberships = const [], this.onSignOut});
  final String? userEmail;
  final List<Map<String, dynamic>> memberships;
  final VoidCallback? onSignOut;

  @override
  State<NativeHomePage> createState() => _NativeHomePageState();
}

class _NativeHomePageState extends State<NativeHomePage> {
  int _selectedIndex = 0;
  int _selectedMembershipIndex = 0;

  List<Widget> get _pages => [
    _HomeTab(
      userEmail: widget.userEmail,
      memberships: widget.memberships,
      selectedMembershipIndex: _selectedMembershipIndex,
      onMembershipSelected: (index) => setState(() => _selectedMembershipIndex = index),
      onSignOut: widget.onSignOut,
    ),
    const _ScanTab(),
    const _ScheduleTab(),
    const _NotificationsTab(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: IndexedStack(index: _selectedIndex, children: _pages),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) =>
            setState(() => _selectedIndex = index),
        backgroundColor: Colors.white,
        indicatorColor: const Color(0xFFE8EDF2),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.home_outlined),
            selectedIcon: Icon(Icons.home_rounded),
            label: 'Beranda',
          ),
          NavigationDestination(
            icon: Icon(Icons.qr_code_scanner_rounded),
            label: 'Scan',
          ),
          NavigationDestination(
            icon: Icon(Icons.calendar_month_outlined),
            selectedIcon: Icon(Icons.calendar_month_rounded),
            label: 'Jadwal',
          ),
          NavigationDestination(
            icon: Icon(Icons.notifications_none_rounded),
            selectedIcon: Icon(Icons.notifications_rounded),
            label: 'Notifikasi',
          ),
        ],
      ),
    );
  }
}

class _HomeTab extends StatelessWidget {
  const _HomeTab({this.userEmail, this.memberships = const [], this.selectedMembershipIndex = 0, this.onMembershipSelected, this.onSignOut});
  final String? userEmail;
  final List<Map<String, dynamic>> memberships;
  final int selectedMembershipIndex;
  final ValueChanged<int>? onMembershipSelected;
  final VoidCallback? onSignOut;

  @override
  Widget build(BuildContext context) {
    return CustomScrollView(
      slivers: [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
          sliver: SliverList(
            delegate: SliverChildListDelegate([
              Row(
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      color: _navy,
                      borderRadius: BorderRadius.circular(15),
                    ),
                    alignment: Alignment.center,
                    child: const Text('d',
                        style: TextStyle(
                            color: Colors.white,
                            fontSize: 30,
                            fontWeight: FontWeight.w800)),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('DELIFORA',
                            style: TextStyle(
                                color: _navy,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 1.5,
                                fontSize: 12)),
                        const SizedBox(height: 2),
                        Text(userEmail ?? 'Ruang kerja lembaga',
                            style: const TextStyle(color: Colors.black54)),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: onSignOut,
                    icon: const Icon(Icons.logout_rounded,
                        color: _navy, size: 29),
                    tooltip: 'Akun',
                  ),
                ],
              ),
              const SizedBox(height: 28),
              const Text('Selamat datang,',
                  style: TextStyle(color: Colors.black54, fontSize: 15)),
              const SizedBox(height: 4),
              const Text('Ruang kerja pendidikan Anda',
                  style: TextStyle(
                      color: _navy, fontSize: 23, fontWeight: FontWeight.w800)),
              if (memberships.isNotEmpty) ...[
                const SizedBox(height: 18),
                const _SectionTitle(title: 'Lembaga aktif'),
                const SizedBox(height: 8),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          (memberships[selectedMembershipIndex.clamp(0, memberships.length - 1)]['organization_name'] ?? 'Lembaga').toString(),
                          style: const TextStyle(color: _navy, fontWeight: FontWeight.w800, fontSize: 16),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Peran: ${((memberships[selectedMembershipIndex.clamp(0, memberships.length - 1)]['roles'] as List?) ?? []).map((role) => role is Map ? role['name'] : null).whereType<String>().join(', ').isEmpty ? 'Anggota' : ((memberships[selectedMembershipIndex.clamp(0, memberships.length - 1)]['roles'] as List?) ?? []).map((role) => role is Map ? role['name'] : null).whereType<String>().join(', ')}',
                          style: const TextStyle(color: Colors.black54, fontSize: 12),
                        ),
                        if (memberships.length > 1) ...[
                          const SizedBox(height: 12),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: List.generate(memberships.length, (index) {
                              final membership = memberships[index];
                              return ChoiceChip(
                                label: Text((membership['organization_name'] ?? 'Lembaga ${index + 1}').toString()),
                                selected: selectedMembershipIndex == index,
                                onSelected: (_) => onMembershipSelected?.call(index),
                              );
                            }),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ] else ...[
                const SizedBox(height: 14),
                const Card(
                  child: ListTile(
                    leading: Icon(Icons.info_outline, color: _navy),
                    title: Text('Belum ada lembaga terhubung'),
                    subtitle: Text('Akun berhasil masuk, tetapi belum memiliki keanggotaan lembaga aktif.'),
                  ),
                ),
              ],
              const SizedBox(height: 18),
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [_navy, Color(0xFF244A68)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(22),
                ),
                child: const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('DELIFORA MOBILE',
                        style: TextStyle(
                            color: Color(0xFFDCC99F),
                            letterSpacing: 1.3,
                            fontWeight: FontWeight.w700,
                            fontSize: 11)),
                    SizedBox(height: 10),
                    Text('Satu ruang untuk\nmengelola pendidikan.',
                        style: TextStyle(
                            color: Colors.white,
                            fontSize: 22,
                            height: 1.25,
                            fontWeight: FontWeight.w700)),
                    SizedBox(height: 12),
                    Text('Akademik • Data • Kehadiran',
                        style: TextStyle(color: Colors.white70, fontSize: 12)),
                  ],
                ),
              ),
              const SizedBox(height: 26),
              const _SectionTitle(title: 'Menu utama'),
              const SizedBox(height: 12),
              const _ModuleGrid(),
              const SizedBox(height: 24),
              const _SectionTitle(title: 'Aktivitas terbaru'),
              const SizedBox(height: 12),
              const Card(
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: Color(0xFFF1EBDD),
                    child: Icon(Icons.info_outline, color: _navy),
                  ),
                  title: Text('Aplikasi Android Delifora'),
                  subtitle: Text(
                      'Antarmuka native sedang disiapkan. Hubungkan akun untuk memuat data lembaga.'),
                  isThreeLine: true,
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Akun terverifikasi • Data lembaga dari server Delifora',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.black45, fontSize: 11),
              ),
            ]),
          ),
        ),
      ],
    );
  }
}

class _ModuleGrid extends StatelessWidget {
  const _ModuleGrid();

  @override
  Widget build(BuildContext context) {
    const modules = [
      (Icons.school_outlined, 'Akademik', 'Tahun ajaran & kelas'),
      (Icons.people_alt_outlined, 'Peserta Didik', 'Data siswa'),
      (Icons.co_present_outlined, 'Guru & Staf', 'Data pendidik'),
      (Icons.fact_check_outlined, 'Presensi', 'Kehadiran harian'),
      (Icons.folder_shared_outlined, 'Data Induk', 'Data lembaga'),
      (Icons.bar_chart_rounded, 'Laporan', 'Ringkasan kegiatan'),
    ];
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      itemCount: modules.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 1.42,
      ),
      itemBuilder: (context, index) {
        final item = modules[index];
        return Card(
          child: InkWell(
            borderRadius: BorderRadius.circular(20),
            onTap: () => ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('${item.$2} akan diaktifkan setelah koneksi akun tersedia.')),
            ),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(item.$1, color: _navy, size: 27),
                  const SizedBox(height: 10),
                  Text(item.$2,
                      style: const TextStyle(
                          color: _navy, fontWeight: FontWeight.w700)),
                  const SizedBox(height: 3),
                  Text(item.$3,
                      style:
                          const TextStyle(color: Colors.black54, fontSize: 11)),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) => Text(title,
      style: const TextStyle(
          color: _navy, fontSize: 17, fontWeight: FontWeight.w800));
}

class _ScanTab extends StatelessWidget {
  const _ScanTab();

  @override
  Widget build(BuildContext context) => const _PlaceholderPage(
        icon: Icons.qr_code_scanner_rounded,
        title: 'Pemindai QR',
        description:
            'Pemindaian QR peserta didik dan guru akan menggunakan kamera perangkat. Integrasi kamera dan validasi presensi menjadi tahap berikutnya.',
      );
}

class _ScheduleTab extends StatelessWidget {
  const _ScheduleTab();

  @override
  Widget build(BuildContext context) => const _PlaceholderPage(
        icon: Icons.calendar_month_rounded,
        title: 'Jadwal',
        description:
            'Jadwal akademik dan kegiatan lembaga akan ditampilkan setelah akun terhubung.',
      );
}

class _NotificationsTab extends StatelessWidget {
  const _NotificationsTab();

  @override
  Widget build(BuildContext context) => const _PlaceholderPage(
        icon: Icons.notifications_none_rounded,
        title: 'Notifikasi',
        description:
            'Pemberitahuan Delifora akan tampil di sini setelah layanan notifikasi diaktifkan.',
      );
}

class _PlaceholderPage extends StatelessWidget {
  const _PlaceholderPage({
    required this.icon,
    required this.title,
    required this.description,
  });

  final IconData icon;
  final String title;
  final String description;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(22),
                decoration: BoxDecoration(
                  color: const Color(0xFFE9EEF2),
                  borderRadius: BorderRadius.circular(24),
                ),
                child: Icon(icon, size: 42, color: _navy),
              ),
              const SizedBox(height: 18),
              Text(title,
                  style: const TextStyle(
                      color: _navy,
                      fontSize: 22,
                      fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              Text(description,
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                      color: Colors.black54, height: 1.5, fontSize: 14)),
            ],
          ),
        ),
      );
}
