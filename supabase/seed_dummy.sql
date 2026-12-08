-- Data DUMMY untuk satu akun. Ganti email di bawah, lalu Run di SQL Editor.
do $$
declare uid uuid; wid uuid;
begin
  select id into uid from auth.users where email = 'aldo123@gmail.com';
  if uid is null then raise exception 'email tidak ditemukan'; end if;
  select id into wid from public.wallets where user_id = uid limit 1;
  if wid is null then
    insert into public.wallets(user_id,name,type,initial_balance) values (uid,'Dompet Dummy','cash',2000000) returning id into wid;
  end if;
  insert into public.transactions(user_id,wallet_id,category_id,type,amount,occurred_on,description,merchant)
  select uid, wid, c.id, v.t, v.amt, current_date - v.d, v.descr, v.mer
  from (values
    ('expense','Makan',28000,1,'beli kopi susu gula aren','Kopi Kenangan'),
    ('expense','Makan',22000,4,'ngopi americano sore','Starbucks'),
    ('expense','Makan',15000,2,'sarapan nasi uduk','Warung Bu Tini'),
    ('expense','Makan',35000,3,'makan siang ayam geprek','Geprek Bensu'),
    ('expense','Makan',18000,6,'jajan boba milk tea','Chatime'),
    ('expense','Makan',42000,8,'makan malam bareng teman bakso','Bakso Pak Kumis'),
    ('expense','Makan',12000,9,'gorengan dan es teh','Angkringan'),
    ('expense','Transport',20000,1,'ojek online ke kampus','Gojek'),
    ('expense','Transport',15000,5,'naik grab motor pulang','Grab'),
    ('expense','Transport',50000,7,'isi bensin motor','Pertamina'),
    ('expense','Transport',8000,10,'parkir motor kampus','Parkir'),
    ('expense','Transport',25000,12,'kereta commuter line','KAI'),
    ('expense','Kos',900000,15,'bayar kos bulanan','Ibu Kos'),
    ('expense','Kos',75000,14,'bayar listrik token','PLN'),
    ('expense','Kos',60000,13,'beli paket internet wifi kos','Indihome'),
    ('expense','Hiburan',54000,6,'nonton film bioskop','XXI'),
    ('expense','Hiburan',54990,11,'langganan netflix','Netflix'),
    ('expense','Hiburan',35000,16,'main game top up','Steam'),
    ('expense','Belanja',120000,9,'beli buku kuliah','Gramedia'),
    ('expense','Belanja',89000,18,'beli kaos baru','Uniqlo'),
    ('expense','Belanja',45000,5,'belanja sabun sampo','Indomaret'),
    ('expense','Lainnya',30000,3,'fotokopi dan print tugas','Fotokopi Kampus'),
    ('income','Uang Saku',1500000,20,'uang saku dari orang tua','Transfer Ortu'),
    ('income','Lainnya',250000,10,'honor jadi asisten dosen','Kampus')
  ) as v(t,cat,amt,d,descr,mer)
  join public.categories c on c.user_id = uid and c.name = v.cat and c.type = v.t;
end $$;
