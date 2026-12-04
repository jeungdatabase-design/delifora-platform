"use client";
import {useEffect,useMemo,useState,FormEvent} from "react";
import {useRouter} from "next/navigation";
import {ArrowLeft,CalendarDays,Plus,Trash2,BookOpen,Edit3,Users,X,Save} from "lucide-react";
import WorkspaceFrame from "@/components/WorkspaceFrame";
type Year={id:string;name:string;isActive:boolean};
type Room={id:string;name:string;academicYearId:string;gradeName:string};
type Subject={id:string;name:string};
type Teacher={id:string;fullName:string};
type Schedule={id:string;dayOfWeek:number;startTime:string;endTime:string;roomLabel:string|null;notes:string|null;classroomId:string;className:string;gradeName:string;subjectId:string;subjectName:string;teacherId:string;teacherName:string;academicYearId:string};
type Entry={key:string;day:string;classroom:string;subject:string;start:string;end:string;notes:string};
const days=[{id:1,name:"Senin"},{id:2,name:"Selasa"},{id:3,name:"Rabu"},{id:4,name:"Kamis"},{id:5,name:"Jumat"},{id:6,name:"Sabtu"}];
const newEntry=(classroom=""):Entry=>({key:Math.random().toString(36).slice(2),day:"1",classroom,subject:"",start:"07:00",end:"07:40",notes:""});
export default function SchedulePage(){
 const router=useRouter();
 const [org,setOrg]=useState("");const [years,setYears]=useState<Year[]>([]);const [rooms,setRooms]=useState<Room[]>([]);const [subjects,setSubjects]=useState<Subject[]>([]);const [teachers,setTeachers]=useState<Teacher[]>([]);const [items,setItems]=useState<Schedule[]>([]);
 const [year,setYear]=useState("");const [formYear,setFormYear]=useState("");const [filterDay,setFilterDay]=useState("all");const [teacher,setTeacher]=useState("");const [entries,setEntries]=useState<Entry[]>([]);const [editing,setEditing]=useState("");
 const [busy,setBusy]=useState(false);const [loading,setLoading]=useState(true);const [notice,setNotice]=useState("");
 async function load(id:string){const r=await fetch("/api/schedules?organizationId="+encodeURIComponent(id),{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Jadwal belum dapat dimuat.");setYears(d.years||[]);setRooms(d.classrooms||[]);setSubjects(d.subjects||[]);setTeachers(d.teachers||[]);setItems(d.schedules||[]);const active=d.years?.find((x:Year)=>x.isActive)?.id||d.years?.[0]?.id||"";setYear(v=>v||active);setFormYear(v=>v||active);setTeacher(v=>v||d.teachers?.[0]?.id||"");}
 useEffect(()=>{let live=true;(async()=>{try{const r=await fetch("/api/platform/session",{cache:"no-store"});if(!r.ok){router.replace("/");return;}const d=await r.json(),m=d.memberships?.[0];if(!m){router.replace("/");return;}if(live){setOrg(m.organization_id);await load(m.organization_id);}}catch(e){setNotice(e instanceof Error?e.message:"Gagal memuat jadwal.");}finally{if(live)setLoading(false);}})();return()=>{live=false}},[router]);
 const visible=useMemo(()=>items.filter(x=>x.academicYearId===year&&(filterDay==="all"||x.dayOfWeek===Number(filterDay))).sort((a,b)=>a.dayOfWeek-b.dayOfWeek||a.startTime.localeCompare(b.startTime)),[items,year,filterDay]);
 const formRooms=rooms.filter(x=>x.academicYearId===formYear);
 function update(key:string,patch:Partial<Entry>){setEntries(v=>v.map(x=>x.key===key?{...x,...patch}:x));}
 function toggleClass(classroom:string,checked:boolean){setEntries(v=>checked?[...v,newEntry(classroom)]:v.filter(x=>x.classroom!==classroom));}
 function reset(){setEditing("");setEntries([]);}
 function beginEdit(x:Schedule){setEditing(x.id);setFormYear(x.academicYearId);setTeacher(x.teacherId);setEntries([{key:"edit",day:String(x.dayOfWeek),classroom:x.classroomId,subject:x.subjectId,start:x.startTime.slice(0,5),end:x.endTime.slice(0,5),notes:x.notes||""}]);setNotice("Mode edit: ubah jadwal lalu simpan.");window.scrollTo({top:0,behavior:"smooth"});}
 async function save(e:FormEvent){e.preventDefault();if(!teacher||!formYear||!entries.length){setNotice("Pilih tahun ajaran, guru, dan minimal satu kelas.");return;}for(const x of entries){if(!x.classroom||!x.subject||!x.day||!x.start||!x.end||x.end<=x.start){setNotice("Lengkapi mapel, hari, dan jam setiap kelas. Jam selesai harus setelah jam mulai.");return;}}
  setBusy(true);setNotice("");let ok=0;const failed:string[]=[];
  try{for(const x of entries){const r=await fetch("/api/schedules",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({organizationId:org,id:editing||undefined,academicYearId:formYear,classroomId:x.classroom,subjectId:x.subject,teacherId:teacher,dayOfWeek:x.day,startTime:x.start,endTime:x.end,notes:x.notes})});const d=await r.json();if(r.ok)ok++;else failed.push(days.find(day=>day.id===Number(x.day))?.name+" / "+(formRooms.find(c=>c.id===x.classroom)?.gradeName||"Kelas")+" "+(formRooms.find(c=>c.id===x.classroom)?.name||"")+" : "+(d.error||"Gagal"));}
   await load(org);setYear(formYear);setFilterDay("all");if(!failed.length)reset();else if(editing)setEditing("");setNotice(ok+" jadwal berhasil disimpan."+(failed.length?" Belum tersimpan: "+failed.join(" | "):" Semua jadwal berhasil disimpan."));
  }catch(err){setNotice(err instanceof Error?err.message:"Terjadi kendala saat menyimpan.");}finally{setBusy(false);}}
 async function remove(id:string){if(!window.confirm("Hapus jadwal ini dari daftar aktif?"))return;setBusy(true);try{const r=await fetch("/api/schedules",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({organizationId:org,id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Gagal menghapus.");await load(org);setNotice(d.message||"Jadwal dihapus.");}catch(e){setNotice(e instanceof Error?e.message:"Terjadi kendala.");}finally{setBusy(false);}}
 if(loading)return <WorkspaceFrame active="schedule"><main className="workspace-loading"><section className="login-card">Menyiapkan jadwal...</section></main></WorkspaceFrame>;
 return <WorkspaceFrame active="schedule"><header className="students-top"><button className="secondary" onClick={()=>router.push("/dashboard")}><ArrowLeft size={16}/> Kembali</button><div className="school-brand"><span className="school-logo"><CalendarDays size={20}/></span><span><b>delifora</b><small>RUANG LEMBAGA</small></span></div></header><section className="students-content">
 <div className="students-title"><div><span className="eyebrow">PENGELOLAAN AKADEMIK</span><h1>Jadwal Pelajaran</h1><p className="school-footnote">Susun jadwal per guru dalam satu pengisian, tanpa mengulang nama guru.</p></div></div>
 {notice&&<div className="students-notice">{notice}</div>}
 <section className="students-panel schedule-form-panel" style={{padding:20,marginBottom:18}}><h2><Users size={20}/> Susun Jadwal Guru</h2>
 <form onSubmit={save} className="student-form-grid">
 <label>Tahun ajaran<select required value={formYear} onChange={e=>{setFormYear(e.target.value);setEntries(v=>v.map(x=>({...x,classroom:""})));}}><option value="">Pilih tahun ajaran</option>{years.map(y=><option key={y.id} value={y.id}>{y.name}{y.isActive?" (Aktif)":""}</option>)}</select></label>
 <label>Nama guru<select required value={teacher} onChange={e=>setTeacher(e.target.value)}><option value="">Pilih guru</option>{teachers.map(x=><option key={x.id} value={x.id}>{x.fullName}</option>)}</select></label>
 <div className="schedule-bulk-entries" style={{gridColumn:"1/-1"}}>
 <div className="schedule-list-head"><div><h3>Pilih kelas</h3><p className="school-footnote">Centang semua kelas yang diajar guru ini. Setiap kelas akan memiliki pengaturan hari, mata pelajaran, dan jam sendiri.</p></div></div>
 <div className="schedule-class-checks" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,marginTop:12}}>
 {formRooms.map(c=><label key={c.id} style={{display:"flex",flexDirection:"row",alignItems:"center",justifyContent:"flex-start",gap:7,minWidth:0,padding:"10px 8px",border:"1px solid var(--border,#e5e7eb)",borderRadius:10,cursor:"pointer",fontSize:14}}>
 <input type="checkbox" checked={entries.some(x=>x.classroom===c.id)} onChange={e=>toggleClass(c.id,e.target.checked)} disabled={busy||!!editing} style={{width:18,height:18,minWidth:18,margin:0,flex:"0 0 18px",accentColor:"#1677ff"}}/>
 <span style={{whiteSpace:"nowrap",fontWeight:700}}>{c.gradeName} {c.name}</span></label>)}
 </div>
 {entries.length>0&&<div style={{marginTop:18}}><h3>Keterangan jam setiap kelas</h3>
 {entries.map((x,i)=><div key={x.key} className="schedule-entry-row" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(135px,1fr))",gap:10,padding:14,marginTop:10,border:"1px solid var(--border,#e5e7eb)",borderRadius:14}}>
 <div style={{gridColumn:"1/-1",display:"flex",alignItems:"center",justifyContent:"space-between"}}><b>{formRooms.find(c=>c.id===x.classroom)?.gradeName} {formRooms.find(c=>c.id===x.classroom)?.name}</b>{!editing&&<button type="button" className="secondary" onClick={()=>toggleClass(x.classroom,false)} disabled={busy}><Trash2 size={15}/> Lepas kelas</button>}</div>
 <label>Hari<select value={x.day} onChange={e=>update(x.key,{day:e.target.value})}>{days.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
 <label>Mata pelajaran<select required value={x.subject} onChange={e=>update(x.key,{subject:e.target.value})}><option value="">Pilih mapel</option>{subjects.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
 <label>Mulai pukul<input type="time" required value={x.start} onChange={e=>update(x.key,{start:e.target.value})}/></label>
 <label>Sampai pukul<input type="time" required value={x.end} onChange={e=>update(x.key,{end:e.target.value})}/></label>
 <label>Catatan (opsional)<input value={x.notes} onChange={e=>update(x.key,{notes:e.target.value})} placeholder="Catatan"/></label>
 </div>)}</div>}
 </div>
 <div className="schedule-form-actions"><button className="primary compact" disabled={busy||!formYear||!teacher||!entries.length}><Save size={15}/>{busy?"Menyimpan...":editing?"Simpan perubahan": "Simpan semua jadwal"}</button>{editing&&<button type="button" className="secondary" onClick={reset} disabled={busy}><X size={15}/> Batal edit</button>}</div>
 </form><p className="school-footnote">Sistem memeriksa bentrok jadwal guru dan kelas. Jika satu baris bentrok, baris lain yang valid tetap dapat tersimpan.</p></section>
 <section className="students-panel schedule-list-panel" style={{padding:20}}><div className="schedule-list-head"><div><h2><CalendarDays size={20}/> Daftar Jadwal</h2><p className="school-footnote">{visible.length} jadwal ditemukan</p></div><div className="schedule-filters"><label>Tahun ajaran<select aria-label="Filter tahun ajaran" value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label><label>Hari<select aria-label="Filter hari" value={filterDay} onChange={e=>setFilterDay(e.target.value)}><option value="all">Semua hari</option>{days.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label></div></div>
 <div className="students-table-wrap schedule-table-wrap"><table className="students-table schedule-table"><thead><tr><th>Hari / Waktu</th><th>Kelas</th><th>Mata Pelajaran</th><th>Guru</th><th>Ruang</th><th>Aksi</th></tr></thead><tbody>{visible.map(x=><tr key={x.id}><td><b>{days.find(d=>d.id===x.dayOfWeek)?.name}</b><small>{x.startTime.slice(0,5)}–{x.endTime.slice(0,5)}</small></td><td>{x.gradeName} {x.className}</td><td>{x.subjectName}</td><td>{x.teacherName}</td><td>{x.roomLabel||"—"}</td><td><div className="schedule-row-actions"><button className="secondary" type="button" onClick={()=>beginEdit(x)} disabled={busy}><Edit3 size={15}/> Edit</button><button className="secondary" type="button" onClick={()=>remove(x.id)} disabled={busy}><Trash2 size={15}/></button></div></td></tr>)}{!visible.length&&<tr><td colSpan={6}>Belum ada jadwal pada pilihan ini.</td></tr>}</tbody></table></div>
 <div className="schedule-mobile-list">{visible.map(x=><article className="schedule-mobile-card" key={x.id}><div className="schedule-mobile-card-top"><div><span className="schedule-day">{days.find(d=>d.id===x.dayOfWeek)?.name}</span><strong>{x.startTime.slice(0,5)} – {x.endTime.slice(0,5)}</strong></div><span className="schedule-class">{x.gradeName} {x.className}</span></div><h3>{x.subjectName}</h3><p><Users size={14}/>{x.teacherName}</p><p><BookOpen size={14}/>{x.roomLabel||"Ruang belum ditentukan"}</p>{x.notes&&<small>{x.notes}</small>}<div className="schedule-mobile-actions"><button className="secondary" onClick={()=>beginEdit(x)} disabled={busy}><Edit3 size={15}/> Edit</button><button className="secondary" onClick={()=>remove(x.id)} disabled={busy}><Trash2 size={15}/> Hapus</button></div></article>)}{!visible.length&&<div className="schedule-empty">Belum ada jadwal pada pilihan ini.</div>}</div>
 </section></section></WorkspaceFrame>;
}
