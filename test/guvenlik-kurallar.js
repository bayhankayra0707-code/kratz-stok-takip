// İş kuralları, giriş güvenliği, yarıda kesilen işlem ve rastgele yük
const c=require('./sahte-sunucu.js')();let ok=0,no=0,n=0;const T=(a,x,d)=>{x?ok++:(no++,console.log('HATA',a,d===undefined?'':JSON.stringify(d).slice(0,300)))};
const P=require('./sahte-sunucu.js').SIFRE,tok={},id=()=>'s13-istek-'+(++n),A=(k,i,p)=>c.faturaApi(i,tok[k]=tok[k]||c.girisYap(k,P).data.token,Object.assign({istekId:id()},p));
const ss=c.SpreadsheetApp.getActive(),sh=a=>ss.getSheetByName(a),K='TSH-001-BYZ-M',I='ANK-01-IADE',D='ANK-01-D-01',R='ANK-01-S-01',st=r=>c.rafStogu_(r.slice(0,6),r,K);
const cik=(k,m,x)=>A(k,'stokCikis',{urunKodu:K,lokasyonId:'ANK-01',rafId:D,miktar:m,birim:'ADET',tur:'SATIS_CIKIS',benzerOnay:true,...x}),gir=(k,m,x)=>A(k,'stokGiris',{urunKodu:K,lokasyonId:'ANK-01',rafId:D,miktar:m,birim:'ADET',tur:'GIRIS',referans:'IRS',benzerOnay:true,...x});
const rt=(k,a,b,m,x)=>A(k,'transferBaslat',{urunKodu:K,kaynakLokasyonId:a.slice(0,6),kaynakRafId:a,hedefLokasyonId:b.slice(0,6),hedefRafId:b,miktar:m,birim:'ADET',benzerOnay:true,...x});
let r;const PA='personel.ank1',MA='mudur.ank1';
// belge
T('irsaliyesiz giriş yok',gir(PA,1,{referans:''}).code==='EKSIK_BILGI');r=gir(PA,100);T('irsaliyeli giriş',r.ok&&/^FAT-/.test(r.data.faturaKodu),r);
T('11 adet fişsiz satış yok',cik(PA,11).code==='EKSIK_BILGI');r=cik(PA,10);T('10 adet fişsiz olur',r.ok,r);const F=r.data.faturaKodu;
// iade eşleşme
const ia=(k,m,x)=>gir(k,m,{tur:'IADE_GIRIS',rafId:I,hasarli:true,...x});
T('uydurma fiş',ia(PA,1,{referans:'uydurma'}).code==='IADE_ESLESMEDI');r=ia(PA,4,{referans:F.toLowerCase()});T('FAT ile iade',r.ok,r);T('fazla iade',ia(PA,7,{referans:F}).code==='IADE_ESLESMEDI');T('kalan iade',ia(PA,6,{referans:F}).ok);T('bitti',ia(PA,1,{referans:F}).code==='IADE_ESLESMEDI');
T('müdür açıklamasız olmaz',!ia(MA,1,{referans:'x'}).ok);T('müdür açıklamayla',ia(MA,1,{referans:'x',aciklama:'fiş kayıp'}).ok);
r=cik(PA,3,{referans:'SIP-9'});T('sipariş no ile iade',ia(PA,3,{referans:'sip-9'}).ok&&ia(PA,1,{referans:r.data.faturaKodu}).code==='IADE_ESLESMEDI');
// hasarlı
T('İADE→satış personel',rt(PA,I,R,1,{aciklama:'x'}).code==='IADE_RAFI');T('İADE→satış müdür açıklamasız',rt(MA,I,R,1).code==='IADE_RAFI');T('müdür açıklamayla',rt(MA,I,R,1,{aciklama:'sağlam'}).ok);
r=rt(PA,I,'MRK-01-D-A1',2);T('İADE→başka şube gönderilir',r.ok,r);const tid=r.data.transferId;T('listede işaretli',A('mudur.mrk','transferListesi').data.find(t=>t.transferId===tid).iadeden);
T('normal rafa alınamaz',A('mudur.mrk','transferTeslimAl',{transferId:tid,hedefRafId:'MRK-01-D-A1',teslimMiktar:2}).code==='IADE_RAFI');T('İADE rafına alınır',A('mudur.mrk','transferTeslimAl',{transferId:tid,hedefRafId:'MRK-01-IADE',teslimMiktar:2}).ok);
// depo satışı, fire
T('depoda mağaza satışı yok',A('mudur.mrk','stokCikis',{urunKodu:K,lokasyonId:'MRK-01',rafId:'MRK-01-D-A1',miktar:1,birim:'ADET',tur:'SATIS_CIKIS'}).code==='YANLIS_LOKASYON');T('depoda online olur',A('mudur.mrk','stokCikis',{urunKodu:K,lokasyonId:'MRK-01',rafId:'MRK-01-D-A1',miktar:1,birim:'ADET',tur:'ONLINE_CIKIS',referans:'S1'}).ok);
T('fire açıklamasız yok',cik(MA,1,{tur:'FIRE_CIKIS'}).code==='EKSIK_BILGI');
// sayım
let s=st(D);r=A(MA,'sayimGir',{urunKodu:K,lokasyonId:'ANK-01',rafId:D,sayilanMiktar:s+10});T('müdür ±10 tek başına',r.data.durum==='ONAYLANDI',r);r=A(MA,'sayimGir',{urunKodu:K,lokasyonId:'ANK-01',rafId:D,sayilanMiktar:s+500});T('büyük fark onaya gider',r.data.durum==='ONAY_BEKLIYOR'&&st(D)===s+10,r);
T('kendisi onaylayamaz',A(MA,'sayimOnayla',{sayimId:r.data.sayimId,karar:'ONAY'}).code==='GOREV_AYRILIGI');T('admin reddeder',A('admin','sayimOnayla',{sayimId:r.data.sayimId,karar:'RED'}).ok);
// giriş
const g=(k,p)=>c.girisYap(k,p);T('mesaj aynı',g('yokki','x').message===g('mudur.izm1','x').message);const t0=c.girisYap('mudur.brs1',P).data.token;let a,b;for(let i=0;i<5;i++){a=g('mudur.brs1','x');b=g('hayalet','x')}T('kilit mesajı aynı',a.code==='HESAP_KILITLI'&&a.message===b.message);T('doğru şifre de bekler',g('mudur.brs1',P).code==='HESAP_KILITLI');T('açık oturum düşmez',c.api('anaVeri',t0,{}).ok);
T('personelde Kilitli görünür',A('admin','kullaniciListesi').data.find(k=>k.kullaniciAdi==='mudur.brs1').durum==='KILITLI');
const u=A('admin','kullaniciListesi').data.find(k=>k.kullaniciAdi==='mudur.brs1');r=A('admin','kodVer',{kullaniciId:u.kullaniciId});r=c.sifreSifirla('mudur.brs1',r.data.kod,'YeniSifre77');T('kod kilidi açar',r.ok&&g('mudur.brs1','YeniSifre77').ok,r);
r=A('admin','kodVer',{kullaniciId:u.kullaniciId});c.sifreSifirla('mudur.brs1','AAAA-AAAA','YeniSifre77');T('yanlış kod sayılır',Number(c.kayitBul_('Kullanicilar','kullaniciAdi','mudur.brs1').kodHataliDeneme)===1);
r=A('admin','personelEkle',{adSoyad:'Deneme Kişi',rol:'PERSONEL',lokasyonlar:['ANK-01']});T('personel ekle+etkinleştir',r.ok&&c.hesapEtkinlestir(r.data.kullaniciAdi,r.data.kod,'Kisi12345').ok,r);
// zamanlayıcı
c.Session.getActiveUser=()=>({getEmail:()=>''});let y=0;try{c.periyodikKontrol()}catch(e){y++}try{c.periyodikKontrol({triggerUid:'5'})}catch(e){y++}T('web çağıramaz',y===2);c.Session.getActiveUser=()=>({getEmail:()=>'a'});c.tetikleyiciKur();c.Session.getActiveUser=()=>({getEmail:()=>''});try{c.periyodikKontrol({triggerUid:'77'});T('zamanlayıcı çalışır',true)}catch(e){T('zamanlayıcı '+e.message,false)}c.Session.getActiveUser=()=>({getEmail:()=>'a'});
// ayırma: KVKK, süre
const tal=(ad,x)=>A('personel.ist2','talepOlustur',{urunKodu:K,kaynakLokasyonId:'ANK-01',isteyenLokasyonId:'IST-02',musteriAd:ad,musteriTel:'05321234567',...x});
r=tal('Zeynepnur Testoğlu');const q=r.data.talepId;A(PA,'talepOnayla',{talepId:q});const nerede=x=>ss.getSheets().filter(z=>JSON.stringify(z.rows).includes(x)).map(z=>z.name).join();T('ad yalnız talepte',nerede('Zeynepnur')==='AyirmaTalepleri',nerede('Zeynepnur'));
let ts=c.kayitBul_('AyirmaTalepleri','talepId',q);c.kayitGuncelle_('AyirmaTalepleri',ts._satir,{islemTarihi:new Date(Date.now()-50*36e5)});c.CacheService.getScriptCache().remove('gecikme_tarandi');r=A(PA,'talepListesi');T('gecikme işareti',r.data.talepler.find(t=>t.talepId===q).gecikti);const gu=()=>c.tumKayitlar_('Uyarilar').filter(x=>x.tur==='AYIRMA_GECIKME'&&x.durum==='ACIK').length;T('gecikme uyarısı',gu()===1);
A(PA,'talepTeslim',{talepId:q});T('kapanınca maskelenir, uyarı kapanır',nerede('Zeynepnur')===''&&nerede('0532 123')===''&&gu()===0,nerede('Zeynepnur'));
A('denetci','talepOlustur',{musteriAd:'Gizli Kişi',musteriTel:'05320000000'});T('denetime müşteri yazılmaz',nerede('Gizli Kişi')==='');
// yarıda kesilme: her yazma çağrısında bir kez hata
const foto=()=>JSON.stringify(['Stok','Hareketler','Transferler','AyirmaTalepleri','Sayimlar','IslenenIstekler'].map(x=>{const l=sh(x);return l.rows.slice(0,l.getLastRow()).filter(z=>z.some(v=>v!==''&&v!=null))}));
const sorunlu=[],islemler=[()=>rt(MA,D,R,1),()=>cik(PA,1),()=>gir(PA,2),()=>rt(PA,D,'IST-01-D-01',1),()=>A(MA,'sayimGir',{urunKodu:K,lokasyonId:'ANK-01',rafId:D,sayilanMiktar:st(D)+1}),()=>{const z=A('personel.ist2','talepListesi').data.talepler.find(t=>t.durum==='BEKLIYOR');return A(PA,'talepOnayla',{talepId:z.talepId})}];tal('Ali Can');
islemler.forEach((f,i)=>{for(let hed=1;hed<30;hed++){const once=foto();let say=0,patladi=false;const eski=[];ss.getSheets().forEach(z=>{const o=z.getRange;eski.push([z,o]);z.getRange=(...a)=>{const g=o(...a),sv=g.setValues;if(sv)g.setValues=v=>{if(++say===hed){patladi=true;throw new Error('Sheets')}return sv(v)};return g}});const r=f();eski.forEach(([z,o])=>z.getRange=o);if(!patladi){T('işlem '+i+' sonunda geçer',r.ok,r);break}if(r.ok||foto()!==once)sorunlu.push([i,hed,r.code])}});
T('yarıda kesilen hiçbir işlem iz bırakmaz',!sorunlu.length,sorunlu);
// rastgele yük
let z=7;const rnd=k=>(z=(z*1103515245+12345)%2147483648)%k;let gec=0;for(let i=0;i<400;i++){const f=[()=>cik(PA,1+rnd(4)),()=>gir(PA,1+rnd(5)),()=>rt(PA,D,R,1+rnd(3)),()=>rt(PA,R,D,1+rnd(3)),()=>rt(PA,D,'IST-01-D-01',1)][rnd(5)];if(f().ok)gec++}
r=A('admin','tutarlilikKontrol').data;T('400 işlem sonrası tutarlı',r.farkSayisi===0,r);const kod=c.tumKayitlar_('Hareketler').filter(h=>h.istekId).reduce((m,h)=>{(m[h.faturaKodu]=m[h.faturaKodu]||new Set).add(h.istekId);return m},{});T('fiş kodu tekil ('+gec+' işlem)',!kod['']&&Object.values(kod).every(x=>x.size===1));
// bakım
const tr=sh('Transferler');c.kayitEkle_('Transferler',{transferId:'TR-X',urunKodu:K,miktar:4,kaynakLokasyonId:'ANK-01',kaynakRafId:I,hedefLokasyonId:'MRK-01',hedefRafId:'MRK-01-D-A1',durum:'TESLIM_ALINDI',teslimMiktar:4});const m0=st('MRK-01-D-A1'),m1=st('MRK-01-IADE');c.bakimKur();c.bakimKur();T('bakım: hasarlı bir kez taşınır',st('MRK-01-D-A1')===m0-4&&st('MRK-01-IADE')===m1+4);T('sayfalar kapalı',ss.getSheets().every(x=>x.kapali&&x.uyari===false));T('tutarlı',A('admin','tutarlilikKontrol').data.farkSayisi===0);
// okuma yükü
let h=0,ca=0;ss.getSheets().forEach(s=>{const o=s.getRange;s.getRange=(...a)=>{const g=o(...a),v=g.getValues;g.getValues=()=>{ca++;const x=v();h+=x.length*(x[0]||[]).length;return x};return g}});cik(PA,1);console.log('bir satışta okuma',ca,'hücre',h);
console.log('S13 OK',ok,'HATA',no);
