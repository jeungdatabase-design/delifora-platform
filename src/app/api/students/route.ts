import { NextRequest, NextResponse } from "next/server";
import { neonAuth } from "@/lib/neon-auth/server";
import { db } from "@/lib/neon-auth/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function userContext() {
  const { data, error } = await neonAuth.getSession();
  if (error || !data?.user?.id) return null;
  return data.user.id;
}

const clean = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const databaseError = (error: unknown) =>
  error as { code?: string; name?: string };

export async function GET(req: NextRequest) {
  try {
    const uid = await userContext();
    if (!uid) {
      return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    }

    const org = req.nextUrl.searchParams.get("organizationId") || "";
    const q = req.nextUrl.searchParams.get("q") || "";
    if (!org) {
      return NextResponse.json({ error: "Lembaga belum dipilih." }, { status: 400 });
    }

    // IMPORTANT: set_config(..., true) is transaction-local. It must run as
    // its own statement in the same explicit transaction as the RLS queries.
    const [, memberRows, students] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_is_org_member(${uid}::uuid, ${org}::uuid) AS ok`,
      db`SELECT s.id,
                s.student_number AS "studentNumber",
                s.national_student_number AS "nationalStudentNumber",
                s.full_name AS "fullName",
                s.gender,
                s.birth_place AS "birthPlace",
                s.birth_date AS "birthDate",
                s.address,
                s.phone,
                s.student_status AS "studentStatus"
         FROM public.df_students s
         WHERE s.organization_id = ${org}::uuid
           AND (${q} = ''
             OR s.full_name ILIKE '%' || ${q} || '%'
             OR COALESCE(s.student_number, '') ILIKE '%' || ${q} || '%'
             OR COALESCE(s.national_student_number, '') ILIKE '%' || ${q} || '%')
         ORDER BY s.full_name
         LIMIT 200`
    ]);

    if (!memberRows[0]?.ok) {
      return NextResponse.json({ error: "Akses lembaga ditolak." }, { status: 403 });
    }

    return NextResponse.json(
      { students },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[students.get]", error);
    return NextResponse.json(
      { error: "Data siswa gagal dimuat. Silakan coba kembali." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const uid = await userContext();
    if (!uid) {
      return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    }

    const body = await req.json();
    const org = clean(body.organizationId);
    const name = clean(body.fullName);

    if (!org || !name) {
      return NextResponse.json(
        { error: "Nama peserta didik wajib diisi." },
        { status: 400 }
      );
    }

    const [, permissionRows, rows] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_has_org_permission(
           ${uid}::uuid, ${org}::uuid, 'students.manage'
         ) AS ok`,
      db`INSERT INTO public.df_students (
           organization_id, student_number, national_student_number, full_name,
           gender, birth_place, birth_date, address, phone, student_status
         )
         SELECT ${org}::uuid,
           NULLIF(${clean(body.studentNumber)}, ''),
           NULLIF(${clean(body.nationalStudentNumber)}, ''),
           ${name},
           NULLIF(${clean(body.gender)}, ''),
           NULLIF(${clean(body.birthPlace)}, ''),
           NULLIF(${clean(body.birthDate)}, '')::date,
           NULLIF(${clean(body.address)}, ''),
           NULLIF(${clean(body.phone)}, ''),
           COALESCE(NULLIF(${clean(body.studentStatus)}, ''), 'active')
         WHERE private.df_has_org_permission(
           ${uid}::uuid, ${org}::uuid, 'students.manage'
         ) AND (SELECT count(*) FROM public.df_students WHERE organization_id=${org}::uuid) < COALESCE((SELECT NULLIF(limit_value->>'value','')::integer FROM private.df_get_org_entitlements(${org}::uuid) WHERE feature_code='limit.students' AND is_enabled),0)
         RETURNING id`
    ]);

    if (!permissionRows[0]?.ok) {
      return NextResponse.json(
        { error: "Tidak memiliki izin mengelola peserta didik." },
        { status: 403 }
      );
    }
    if (!rows.length) {
      return NextResponse.json({ error: "Batas peserta didik pada paket lembaga telah tercapai atau fitur belum tersedia." }, { status: 403 });
    }

    return NextResponse.json(
      { id: rows[0].id, message: "Peserta didik berhasil ditambahkan." },
      { status: 201 }
    );
  } catch (error) {
    const code = databaseError(error).code;
    if (code === "23505") {
      return NextResponse.json(
        { error: "NIS atau NISN sudah digunakan di lembaga ini." },
        { status: 409 }
      );
    }
    if (code === "22P02" || code === "22007" || code === "22008") {
      return NextResponse.json(
        { error: "Periksa kembali format tanggal atau data yang dimasukkan." },
        { status: 400 }
      );
    }
    console.error("[students.post]", error);
    return NextResponse.json(
      { error: "Data belum dapat disimpan. Periksa kembali isian Anda." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const uid = await userContext();
    if (!uid) {
      return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    }

    const body = await req.json();
    const org = clean(body.organizationId);
    const id = clean(body.id);
    const name = clean(body.fullName);
    if (!org || !id || !name) {
      return NextResponse.json(
        { error: "Data perubahan belum lengkap." },
        { status: 400 }
      );
    }

    const [, permissionRows, rows] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_has_org_permission(
           ${uid}::uuid, ${org}::uuid, 'students.manage'
         ) AS ok`,
      db`UPDATE public.df_students
         SET student_number = NULLIF(${clean(body.studentNumber)}, ''),
             national_student_number = NULLIF(${clean(body.nationalStudentNumber)}, ''),
             full_name = ${name},
             gender = NULLIF(${clean(body.gender)}, ''),
             birth_place = NULLIF(${clean(body.birthPlace)}, ''),
             birth_date = NULLIF(${clean(body.birthDate)}, '')::date,
             address = NULLIF(${clean(body.address)}, ''),
             phone = NULLIF(${clean(body.phone)}, ''),
             student_status = COALESCE(NULLIF(${clean(body.studentStatus)}, ''), 'active'),
             updated_at = now()
         WHERE id = ${id}::uuid
           AND organization_id = ${org}::uuid
           AND private.df_has_org_permission(
             ${uid}::uuid, ${org}::uuid, 'students.manage'
           )
         RETURNING id`
    ]);

    if (!permissionRows[0]?.ok) {
      return NextResponse.json(
        { error: "Tidak memiliki izin mengelola peserta didik." },
        { status: 403 }
      );
    }
    if (!rows.length) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Data berhasil diperbarui." });
  } catch (error) {
    const code = databaseError(error).code;
    if (code === "23505") {
      return NextResponse.json(
        { error: "NIS atau NISN sudah digunakan di lembaga ini." },
        { status: 409 }
      );
    }
    if (code === "22P02" || code === "22007" || code === "22008") {
      return NextResponse.json(
        { error: "Periksa kembali format tanggal atau data yang dimasukkan." },
        { status: 400 }
      );
    }
    console.error("[students.patch]", error);
    return NextResponse.json(
      { error: "Perubahan gagal disimpan. Periksa kembali isian Anda." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const uid = await userContext();
    if (!uid) {
      return NextResponse.json({ error: "Silakan masuk kembali." }, { status: 401 });
    }

    const org = req.nextUrl.searchParams.get("organizationId") || "";
    const id = req.nextUrl.searchParams.get("id") || "";
    if (!org || !id) {
      return NextResponse.json({ error: "Data belum lengkap." }, { status: 400 });
    }

    const [, permissionRows, rows] = await db.transaction([
      db`SELECT set_config('app.neon_user_id', ${uid}, true)`,
      db`SELECT private.df_has_org_permission(
           ${uid}::uuid, ${org}::uuid, 'students.manage'
         ) AS ok`,
      db`DELETE FROM public.df_students
         WHERE id = ${id}::uuid
           AND organization_id = ${org}::uuid
           AND private.df_has_org_permission(
             ${uid}::uuid, ${org}::uuid, 'students.manage'
           )
         RETURNING id`
    ]);

    if (!permissionRows[0]?.ok) {
      return NextResponse.json(
        { error: "Tidak memiliki izin mengelola peserta didik." },
        { status: 403 }
      );
    }
    if (!rows.length) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Peserta didik berhasil dihapus." });
  } catch (error) {
    console.error("[students.delete]", error);
    return NextResponse.json(
      { error: "Data tidak dapat dihapus karena masih digunakan atau terjadi kendala." },
      { status: 409 }
    );
  }
}
