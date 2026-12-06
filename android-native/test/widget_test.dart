import 'package:flutter_test/flutter_test.dart';
import 'package:delifora/main.dart';

void main() {
  testWidgets('Delifora native app shows four bottom destinations', (tester) async {
    await tester.pumpWidget(const DeliforaApp());

    expect(find.text('Beranda'), findsOneWidget);
    expect(find.text('Scan'), findsOneWidget);
    expect(find.text('Jadwal'), findsOneWidget);
    expect(find.text('Notifikasi'), findsOneWidget);
    expect(find.text('Ruang kerja pendidikan Anda'), findsOneWidget);
  });
}
