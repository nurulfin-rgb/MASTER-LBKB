-- MASTER LBKB: skema awal Supabase (PostgreSQL)
-- Jalankan di Supabase SQL Editor setelah membuat project.

create table if not exists public.master_kode_baca (
  kode text primary key,
  keterangan text not null,
  aktif boolean not null default true
);

insert into public.master_kode_baca (kode,keterangan) values
('1','KWH METER TINGGI'),('2','GANTI KWH METER'),('3','ANJING GALAK'),('7','STAN DARI PELANGGAN'),
('D','PELANGGAN TIDAK SESUAI RBM'),('E','RUMAH TUTUP'),('F','RUMAH KOSONG'),('I','KWH METER DIDALAM BANGUNAN'),
('L','TARIF TIDAK SESUAI'),('M','KWH KURANG TAGIH'),('N','KWH LEBIH TAGIH'),('U','PEMADAMAN'),('W','BENCANA'),
('A','KWH METER MACET'),('B','KWH METER MUNDUR'),('C','KWH METER TIDAK ADA'),('H','KWH METER BURAM/PECAH'),
('J','SEGEL TIDAK ADA'),('K','MCB PERLU DIPERIKSA'),('Z','NORMAL')
on conflict (kode) do update set keterangan=excluded.keterangan;

create table if not exists public.master_petugas (
  kode_awal_rbm text primary key,
  petugas text not null unique,
  nama text not null,
  aktif boolean not null default true
);

insert into public.master_petugas (kode_awal_rbm,petugas,nama) values
('MFAGAD','51806.01','NASRUDDIN ALBANA'),('MFAGAM','51806.02','WAHYU ADI P'),
('MFAGAY','51806.03','AHMAD THORIQ'),('MFAGAK','51806.04','SUPRIAWAN'),
('MFAGAS','51806.05','IRSYADUS SHOLIHIN'),('MFAGBD','51806.06','MOH. SHOBIRUL FIKRI'),
('MFAGBF','51806.07','FAHRUR R'),('MFAGBE','51806.08','AHMAD VICKY NUR'),
('MFAGBM','51806.09','AL KAF AZIZI'),('MFAGBR','51806.10','AH. YUSUF'),
('MFAGCH','51806.11','AHMAD JUNAIDI RUDIYANTO'),('MFAGCG','51806.12','BAGUS BUDIATMA'),
('MFAGCR','51806.13','ROFI THOHA'),('MFAGCS','51806.14','AFLAH ZAMRONI'),
('MFAGCW','51806.15','WAHYU ALAN DWI PRAYOGA'),('MFAGAR','51806.16','MUHAMMAD AMRI SALAM')
on conflict (kode_awal_rbm) do update set petugas=excluded.petugas,nama=excluded.nama;

create table if not exists public.periode (
  blth char(6) primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.hasil_baca (
  id bigint generated always as identity primary key,
  blth char(6) not null references public.periode(blth) on delete cascade,
  idpel text not null,
  nomor bigint,
  nama text,
  alamat text,
  tarif text,
  daya numeric,
  kdbaca text references public.master_kode_baca(kode),
  kode_rbm text,
  petugas text,
  nama_petugas text,
  status_petugas text,
  tglbaca timestamptz,
  stan_meter numeric,
  stan_baca numeric,
  pemkwh numeric,
  jamnyala numeric,
  created_at timestamptz not null default now(),
  unique (blth,idpel)
);
create index if not exists hasil_baca_blth_idx on public.hasil_baca(blth);
create index if not exists hasil_baca_kdbaca_idx on public.hasil_baca(blth,kdbaca);
create index if not exists hasil_baca_petugas_idx on public.hasil_baca(blth,petugas);
create index if not exists hasil_baca_rbm_idx on public.hasil_baca(kode_rbm);
-- Mempercepat pembandingan progres berdasarkan pasangan IDPEL + KDBACA antarperiode.
create index if not exists hasil_baca_progress_pair_idx on public.hasil_baca(blth, idpel, kdbaca);

-- RLS aktif. Kebijakan akses authenticated sengaja belum dibuka sampai akun/login aplikasi ditetapkan.
alter table public.master_kode_baca enable row level security;
alter table public.master_petugas enable row level security;
alter table public.periode enable row level security;
alter table public.hasil_baca enable row level security;

-- View rekap otomatis untuk dipakai menu REKAP.
create or replace view public.v_rekap_lbkb as
select p.blth, k.kode, k.keterangan, count(h.id) as jumlah
from public.periode p
cross join public.master_kode_baca k
left join public.hasil_baca h on h.blth=p.blth and h.kdbaca=k.kode
group by p.blth,k.kode,k.keterangan;


-- Beri akses CRUD kepada pengguna yang sudah login melalui Supabase Auth.
do $$
declare t text;
begin
  foreach t in array array['master_kode_baca','master_petugas','periode','hasil_baca'] loop
    execute format('drop policy if exists "authenticated full access" on public.%I', t);
    execute format('create policy "authenticated full access" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- PROGRES MASTER LBKB:
-- Bandingkan pasangan (idpel, kdbaca) pada periode sebelumnya dan sekarang.
-- Ada pada kedua periode = Tindak Lanjut; hanya periode sebelumnya = Sukses;
-- hanya periode sekarang = Baru. Perbandingan dilakukan untuk periode pilihan pengguna.
