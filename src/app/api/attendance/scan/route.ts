import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const clean = (v: unknown) => typeof v === "string" ? v.trim() : "";
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
export async function POST(req: NextRequest) {
  try {
    const { data, error } = await neonAuth.getSession();
    const uid = data?.user?.id;
    if (error || !uid) return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    const body = await req.json();
    const org = clean(body.organizationId), token = clean(body.token);
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (!org || !token || !validDate(date))
      return NextResponse.json({ error: "QR, lembaga, dan tanggal absensi wajib diisi." }, { status: 400 });
    if (token.length > 256) return NextResponse.json({ error: "QR tidak valid." }, { status: 400 });
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const [, permission] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_has_org_permission(${uid}::uuid, ${org}::uuid, 'attendance.manage') AS ok, private.df_org_has_feature(${org}::uuid, 'module.attendance') AS feature`
    ]);
    if (!permission[0]?.ok) return NextResponse.json({ error: "Hanya Admin Sekolah yang dapat mengoperasikan scanner presensi." }, { status: 403 });
    if (!permission[0]?.feature) return NextResponse.json({ error: "Modul presensi tidak termasuk paket lembaga ini." }, { status: 403 });

    const [, teacherRows] = await db.transaction([db`SELECT set_config('app.neon_user_id', ${uid}, true)`, db`SELECT t.id AS "teacherId", t.full_name AS "fullName", t.employee_number AS "employeeNumber"
      FROM public.df_teacher_qr_tokens q JOIN public.df_teachers t ON t.id=q.teacher_id
      WHERE q.organization_id=${org}::uuid AND q.token_hash=${tokenHash} AND q.revoked_at IS NULL
        AND t.employment_status='active' LIMIT 1`]);
    const [, studentRows] = await db.transaction([db`SELECT set_config('app.neon_user_id', ${uid}, true)`, db`SELECT s.id AS "studentId",s.full_name AS "fullName",
      s.national_student_number AS "studentNumber",e.academic_year_id AS "academicYearId",
      e.classroom_id AS "classroomId",c.name AS "className",g.name AS "gradeName"
      FROM public.df_student_qr_tokens q JOIN public.df_students s ON s.id=q.student_id
      JOIN public.df_enrollments e ON e.student_id=s.id AND e.organization_id=q.organization_id AND e.enrollment_status='active'
      JOIN public.df_academic_years ay ON ay.id=e.academic_year_id AND ay.is_active=true
      JOIN public.df_classrooms c ON c.id=e.classroom_id AND c.is_active=true
      JOIN public.df_grade_levels g ON g.id=c.grade_level_id
      WHERE q.organization_id=${org}::uuid AND q.token_hash=${tokenHash} AND q.revoked_at IS NULL
        AND s.student_status='active'
      ORDER BY e.created_at DESC NULLS LAST LIMIT 1`]);
    const teacher = teacherRows[0], student = studentRows[0];
    if (teacher && student) return NextResponse.json({ error: "QR terhubung ke lebih dari satu identitas. Hubungi admin." }, { status: 409 });
    if (!teacher && !student) return NextResponse.json({ error: "QR tidak dikenal, sudah diganti, atau identitas tidak aktif." }, { status: 404 });

    if (teacher) {
      const [, saved] = await db.transaction([db`SELECT set_config('app.neon_user_id', ${uid}, true)`, db`INSERT INTO public.df_teacher_attendance
        (organization_id,teacher_id,attendance_date,status,check_in,marked_by)
        VALUES (${org}::uuid,${teacher.teacherId}::uuid,${date}::date,'present',localtime,${uid}::uuid)
        ON CONFLICT (organization_id,teacher_id,attendance_date)
        DO UPDATE SET
          check_in=COALESCE(public.df_teacher_attendance.check_in,EXCLUDED.check_in),
          check_out=CASE WHEN public.df_teacher_attendance.check_in IS NOT NULL AND public.df_teacher_attendance.check_out IS NULL THEN localtime ELSE public.df_teacher_attendance.check_out END,
          updated_at=now(), marked_by=${uid}::uuid
        WHERE public.df_teacher_attendance.check_out IS NULL
        RETURNING check_in AS "checkIn", check_out AS "checkOut"`]);
      await db.transaction([db`SELECT set_config('app.neon_user_id', ${uid}, true)`, db`UPDATE public.df_teacher_qr_tokens SET last_used_at=now()
        WHERE organization_id=${org}::uuid AND token_hash=${tokenHash} AND revoked_at IS NULL`]);
      if (!saved.length) return NextResponse.json({ error: "Presensi guru hari ini sudah lengkap (jam masuk dan pulang tercatat)." }, { status: 409 });
      const record = saved[0];
      const action = record.checkOut ? "Pulang" : "Masuk";
      return NextResponse.json({ success: true, personType: "teacher", person: teacher, action, checkIn: record.checkIn, checkOut: record.checkOut,
        message: teacher.fullName + " berhasil dicatat " + action.toLowerCase() + "." },
        { headers: { "Cache-Control": "no-store" } });
    }

    const [, saved] = await db.transaction([db`SELECT set_config('app.neon_user_id', ${uid}, true)`, db`INSERT INTO public.df_student_attendance
      (organization_id,academic_year_id,classroom_id,student_id,attendance_date,status,check_in,marked_by)
      VALUES (${org}::uuid,${student.academicYearId}::uuid,${student.classroomId}::uuid,
        ${student.studentId}::uuid,${date}::date,'present',localtime,${uid}::uuid)
      ON CONFLICT (organization_id,student_id,attendance_date)
      DO UPDATE SET classroom_id=EXCLUDED.classroom_id,academic_year_id=EXCLUDED.academic_year_id,
        status='present',check_in=COALESCE(public.df_student_attendance.check_in,EXCLUDED.check_in),
        marked_by=EXCLUDED.marked_by,updated_at=now() RETURNING id`]);
    await db.transaction([db`SELECT set_config('app.neon_user_id', ${uid}, true)`, db`UPDATE public.df_student_qr_tokens SET last_used_at=now()
      WHERE organization_id=${org}::uuid AND token_hash=${tokenHash} AND revoked_at IS NULL`]);
    if (!saved.length) return NextResponse.json({ error: "Presensi siswa gagal disimpan." }, { status: 500 });
    return NextResponse.json({ success: true, personType: "student", person: { id: student.studentId, fullName: student.fullName,
      studentNumber: student.studentNumber }, className: [student.gradeName,student.className].filter(Boolean).join(" "),
      date, action: "Hadir", message: student.fullName + " berhasil dicatat Hadir." },
      { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[attendance.scan]", e);
    return NextResponse.json({ error: "Presensi QR belum dapat disimpan. Silakan coba kembali." }, { status: 500 });
  }
}
