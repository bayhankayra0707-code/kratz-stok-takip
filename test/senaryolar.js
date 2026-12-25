// Kötü durum senaryoları
const c=require('./sahte-sunucu.js')();let ok=0,bad=0;const T=(a,x,d)=>{x?ok++:bad++;console.log(x?'OK  ':'HATA',a,x?'':JSON.stringify(d||'').slice(0,300))};
const P=require('./sahte-sunucu.js').SIFRE,L=u=>c.girisYap(u,P).data.token,all=s=>c.tumKayitlar_(s);
const pi=L('personel.ist1'),mi=L('mudur.ist1'),pa=L('personel.ank1'),ma=L('mudur.ank1'),ad=L('admin'),on=L('online.op');
let n=0;const id=()=>'test-istek-'+(++n),A=(t,i,p)=>c.faturaApi(i,t,Object.assign({istekId:id()},p));
const K='TSH-001-BYZ-M',R='IST-01-D-01',st=(r=R,k=K,l='IST-01')=>c.rafStogu_(l,r,k);
const cik=(t,m,x)=>A(t,'stokCikis',Object.assign({urunKodu:K,lokasyonId:'IST-01',rafId:R,miktar:m,birim:'ADET',tur:'SATIS_CIKIS',referans:'F-'+n},x)),gir=(t,m,x)=>A(t,'stokGiris',Object.assign({urunKodu:K,lokasyonId:'IST-01',rafId:R,miktar:m,birim:'ADET',tur:'GIRIS',referans:'IRS-1'},x));
const uy=t=>all('Uyarilar').filter(u=>u.tur===t&&u.durum==='ACIK');let r,s;
gir(mi,50);s=st();
// S1
r=A(pi,'urunAra',{q:'TSH-001-BYZ-X'});T('S1 yanlış kod: öneri gelir',r.ok&&!r.data.urunler.length&&r.data.benzerler.length>0,r);
r=A(pi,'sorunBildir',{q:'8699999999999'});T('S1 bildir → uyarı',r.ok&&uy('URUN_BULUNAMADI').length===1,r);A(pi,'sorunBildir',{q:'8699999999999'});T('S1 aynı bildirim çoğalmaz',uy('URUN_BULUNAMADI').length===1);
r=A(pi,'sorunBildir',{q:'8690000000002',urunKodu:K});T('S1 yanlış eşleşme uyarısı müdürde',r.ok&&c.api('uyariListesi',mi,{}).data.some(u=>u.tur==='YANLIS_ESLESME'),r);
r=A(pi,'sorunBildir',{q:'=1+1'});T('formül metni düz yazılır',r.ok&&!all('Uyarilar').some(u=>/^=/.test(u.mesaj)||/^=/.test(u.referans)));
// S2
r=cik(pi,s+5);T('S2 fazla çıkış engellenir',r.code==='STOK_YETERSIZ'&&r.detay.mevcut===s&&st()===s&&r.detay.alternatifler.length>0,r);
// S3
const ayni={istekId:'ayni-istek-1',urunKodu:K,lokasyonId:'IST-01',rafId:R,miktar:2,birim:'ADET',tur:'SATIS_CIKIS'};
r=c.faturaApi('stokCikis',pi,ayni);const f1=r.data.faturaKodu;r=c.faturaApi('stokCikis',pi,ayni);T('S3 çift gönderim tek kayıt',r.ok&&r.data.tekrar&&st()===s-2,r);T('S3 fiş kodu aynı',r.data.faturaKodu===f1);
r=cik(pi,2);T('S3 yeni formla aynısı → sorar',r.code==='BENZER_ISLEM'&&st()===s-2,r);
r=cik(pi,2,{benzerOnay:true});T('S3 "ayrı işlem" → kaydeder',r.ok&&st()===s-4,r);
r=cik(mi,2);T('S3 başka kişi sorulmaz',r.ok&&st()===s-6,r);
r=cik(pi,3);T('S3 farklı miktar sorulmaz',r.ok&&st()===s-9,r);
// S4
r=A(pi,'islemDurumu',{istekId:'ayni-istek-1'});T('S4 kaydedilmiş işlem bulunur',r.ok&&r.data.kaydedildi,r);r=A(pi,'islemDurumu',{istekId:'hic-gitmedi-9'});T('S4 kaydedilmemiş',r.ok&&!r.data.kaydedildi);
r=A(pa,'islemDurumu',{istekId:'ayni-istek-1'});T('S4 başkasının işlemi gösterilmez',!r.data.kaydedildi);
// S5
s=st();r=cik(mi,s-1);r=cik(pi,2,{gorulenMiktar:s,benzerOnay:true});T('S5 eşzamanlı: ikincisi neden + güncel miktar',r.code==='STOK_DEGISTI'&&r.detay.mevcut===1&&/Kadıköy Mağaza Müdürü/.test(r.message)&&st()===1,r);
r=cik(pi,1,{gorulenMiktar:s});T('S5 kalan yeterse geçer',r.ok&&st()===0,r);r=cik(pi,1);T('S5 eksiye düşmez',r.code==='STOK_YETERSIZ'&&st()===0,r);
gir(mi,40);
// S6
r=cik(pi,1,{rafId:'ANK-01-D-01'});T('S6 başka şubenin rafı',r.code==='YANLIS_RAF',r);
r=gir(pi,7);const h=all('Hareketler').filter(x=>x.tur==='GIRIS').pop();s=st();
r=A(pi,'islemGeriAl',{hareketId:h.hareketId,neden:''});T('S6 nedensiz geri alma yok',r.code==='EKSIK_BILGI');
r=A(pi,'islemGeriAl',{hareketId:h.hareketId,neden:'yanlış ürün'});T('S6 kendi işlemini geri alır',r.ok&&st()===s-7&&/^FAT-/.test(r.data.faturaKodu),r);
T('S6 asıl kayıt silinmedi, uyarı düştü',!!all('Hareketler').find(x=>x.hareketId===h.hareketId)&&uy('ISLEM_GERI_ALINDI').length===1);
r=A(mi,'islemGeriAl',{hareketId:h.hareketId,neden:'x'});T('S6 ikinci kez geri alınamaz',r.code==='GERI_ALINMIS',r);
r=gir(pi,7);T('S6 geri alınınca doğrusu sorulmadan girilir',r.ok,r);
const h2=all('Hareketler').filter(x=>x.tur==='GIRIS').pop();r=A(pa,'islemGeriAl',{hareketId:h2.hareketId,neden:'x'});T('S6 başka şube geri alamaz',r.code==='LOKASYON_YETKISI',r);
c.kayitGuncelle_('Hareketler',h2._satir,{tarih:new Date(Date.now()-20*6e4)});r=A(pi,'islemGeriAl',{hareketId:h2.hareketId,neden:'x'});T('S6 15 dk sonra personel alamaz',r.code==='YETKISIZ',r);r=A(mi,'islemGeriAl',{hareketId:h2.hareketId,neden:'x'});T('S6 müdür alabilir',r.ok,r);
r=c.api('hareketGecmisi',pi,{urunKodu:K});T('S6 geçmişte "geri alındı"',r.data.find(x=>x.hareketId===h.hareketId).geriAlindi&&r.data.some(x=>x.tur==='IPTAL'));
// giriş malı satıldıysa
gir(mi,5,{rafId:'IST-01-S-02',urunKodu:'GML-002-MAV-S'});const h3=all('Hareketler').filter(x=>x.tur==='GIRIS').pop();const q=st('IST-01-S-02','GML-002-MAV-S');cik(mi,q,{rafId:'IST-01-S-02',urunKodu:'GML-002-MAV-S'});r=A(mi,'islemGeriAl',{hareketId:h3.hareketId,neden:'x'});T('S6 satılmış malın girişi geri alınamaz',r.code==='STOK_YETERSIZ',r);
// S7+S9
s=st();r=A(pi,'sayimGir',{urunKodu:K,lokasyonId:'IST-01',rafId:R,sayilanMiktar:s-3});const sid=r.data.sayimId;T('S7 personel sayımı onaya gider, stok aynı',r.data.durum==='ONAY_BEKLIYOR'&&st()===s,r);
r=A(mi,'sayimGir',{urunKodu:K,lokasyonId:'IST-01',rafId:R,sayilanMiktar:s-3});T('S7 bekleyen varken ikinci sayım yok',r.code==='SAYIM_BEKLIYOR'&&st()===s,r);
r=A(pi,'sayimOnayla',{sayimId:sid,karar:'ONAY'});T('S9 personel onaylayamaz + uyarı',r.code==='YETKISIZ'&&uy('YETKISIZ_ISLEM').length>0&&st()===s,r);
r=A(mi,'sayimOnayla',{sayimId:sid,karar:'ONAY'});T('S7 müdür onayı fark kadar düzeltir',r.ok&&st()===s-3,r);
r=A(pi,'sayimGir',{urunKodu:K,lokasyonId:'IST-01',rafId:R,sayilanMiktar:st()});T('S7 sonra yeniden sayılabilir',r.ok&&r.data.durum==='ESLESTI',r);
// S8
s=st();const tr=(t,m)=>A(t,'transferBaslat',{urunKodu:K,kaynakLokasyonId:'IST-01',kaynakRafId:R,hedefLokasyonId:'ANK-01',miktar:m,birim:'ADET'});
r=tr(pi,4);let ti=r.data.transferId;T('S8 yola çıkan düşer',st()===s-4);
r=A(pa,'transferIptal',{transferId:ti,neden:'x'});T('S8 hedef geri çağıramaz',r.code==='LOKASYON_YETKISI',r);
let t=all('Transferler').pop();c.kayitGuncelle_('Transferler',t._satir,{baslamaTarihi:new Date(Date.now()-80*36e5)});c.CacheService.getScriptCache().remove('gecikme_tarandi');
r=c.api('transferListesi',mi,{});const x=r.data.find(y=>y.transferId===ti);T('S8 gecikme kendiliğinden bulunur',x.gecikti&&x.bekleyenSaat===80&&x.geriCagrilabilir&&uy('TRANSFER_GECIKME').length===2,x);
r=A(pi,'transferIptal',{transferId:ti,neden:'x'});T('S8 eski transferi personel çağıramaz',r.code==='YETKISIZ',r);
r=A(mi,'transferIptal',{transferId:ti,neden:'teslim alınmadı'});T('S8 müdür geri çağırır, stok döner, uyarı kapanır',r.ok&&st()===s&&!uy('TRANSFER_GECIKME').length&&/^FAT/.test(r.data.faturaKodu),r);
r=A(pa,'transferTeslimAl',{transferId:ti,hedefRafId:'ANK-01-D-01',teslimMiktar:4});T('S8 geri çağrılan teslim alınamaz',r.code==='TRANSFER_DURUMU',r);
r=tr(mi,3);ti=r.data.transferId;r=A(ma,'transferReddet',{transferId:ti,neden:'yanlış'});T('S8 red hâlâ çalışır',r.ok&&st()===s,r);
r=tr(mi,6);ti=r.data.transferId;r=A(pa,'transferTeslimAl',{transferId:ti,hedefRafId:'ANK-01-D-01',teslimMiktar:4});T('E eksik teslim uyarısı',r.ok&&r.data.eksik===2&&uy('TRANSFER_FARKI').length===1,r);
// S10
r=gir(pi,2,{birim:'KG'});T('S10 kg reddedilir',r.code==='GECERSIZ_BIRIM');r=gir(pi,2.5);T('S10 küsurat reddedilir',r.code==='GECERSIZ_MIKTAR');r=gir(pi,100,{birim:'KOLI'});T('S10 koli yanlışı sınıra takılır',r.code==='MIKTAR_LIMIT',r);
s=st();r=gir(pi,1,{birim:'KOLI'});T('S10 1 koli = 20 adet',st()===s+20,r);
// Ek
r=gir(pi,1,{tur:'IADE_GIRIS',referans:'F1',hasarli:true});T('E hasarlı iade satış rafına konamaz',r.code==='YANLIS_RAF');
const pas=all('Urunler').find(u=>u.aktif!==true);r=gir(pi,1,{urunKodu:pas.urunKodu});T('E pasif ürün',r.code==='PASIF_URUN',r);
for(let i=0;i<5;i++)r=c.girisYap('personel.mrk','yanlis123');T('E kilit + uyarı',r.code==='HESAP_KILITLI'&&uy('HESAP_KILITLENDI').length===1,r);
r=c.api('tutarlilikKontrol',ad,{});T('Stok = hareket toplamı (geri almalardan sonra)',r.data.farkSayisi===0,r.data);
const k0=all('Stok')[0];c.kayitGuncelle_('Stok',k0._satir,{miktar:999});r=c.api('tutarlilikKontrol',ad,{});T('E elle müdahale yakalanır',r.data.farkSayisi===1);
r=c.faturaListesi(ad,{});T('fiş listesi çalışır',r.ok&&r.data.length>10);
r=c.api('islemGeriAl',L('denetci'),{});T('denetçi geri alamaz',r.code==='YETKISIZ');
console.log(ok,'geçti',bad,'kaldı');
