// Bana Ayır, benzer ürün, transfer önerisi, mesafe
const c=require('./sahte-sunucu.js')();let ok=0,no=0;const T=(a,x)=>{x?ok++:(no++,console.log('XX',a))};
const gir=k=>{const r=c.girisYap(k,require('./sahte-sunucu.js').SIFRE);return (r.data||r).token};
const tk={};const A=(k,i,p)=>c.api(i,tk[k]=tk[k]||gir(k),p||{});let n=0;const id=()=>'test-istek-'+(++n);
const kod='TSH-001-SYH-M';
const S=(l,k=kod)=>{const o={sat:0,ayr:0};A('admin','stokSorgula',{urunKodu:k}).data.satirlar.filter(s=>s.lokasyonId===l).forEach(s=>{if(s.rafTuru==='AYRILMIS')o.ayr+=s.miktar;else if(s.satilabilir)o.sat+=s.miktar});return o};
const tl=k=>A(k,'talepListesi').data;
// IST-01 has 2; IST-02 personel requests from IST-01
const T1=()=>A('personel.ist2','talepOlustur',{istekId:id(),urunKodu:kod,kaynakLokasyonId:'IST-01',isteyenLokasyonId:'IST-02',musteriAd:'Ayşe Yılmaz',musteriTel:'+90 532 123 45 6'+(n%10)});
const b0=S('IST-01');T('başta 2',b0.sat===2&&b0.ayr===0);
const t1=T1(),t2=T1(),t3=T1();T('3 talep',t1.ok&&t2.ok&&t3.ok);if(!t1.ok)console.log(t1);
T('talep stok değiştirmez',S('IST-01').sat===2);
T('rozet 3',A('personel.ist1','talepListesi',{yalnizSayi:true}).data.bekleyen===3);
T('gönderen rozet 0',A('personel.ist2','talepListesi',{yalnizSayi:true}).data.bekleyen===0);
T('ilgisiz şube görmez',tl('personel.ank1').talepler.length===0);
T('telefon biçimi',/^0532 123 45 6\d$/.test(tl('personel.ist1').talepler[0].musteriTel));
const ids=[t1,t2,t3].map(t=>t.data.talepId);
T('gönderen onaylayamaz',!A('personel.ist2','talepOnayla',{istekId:id(),talepId:ids[0]}).ok);
T('ilgisiz onaylayamaz',!A('personel.ank1','talepOnayla',{istekId:id(),talepId:ids[0]}).ok);
const oid=id();const o1=A('personel.ist1','talepOnayla',{istekId:oid,talepId:ids[0]});T('onay',o1.ok);if(!o1.ok)console.log(o1);
let s=S('IST-01');T('-1/+1',s.sat===1&&s.ayr===1);
T('aynı istek tekrar',A('personel.ist1','talepOnayla',{istekId:oid,talepId:ids[0]}).ok&&S('IST-01').ayr===1);
T('iki kişi aynı talep',A('mudur.ist1','talepOnayla',{istekId:id(),talepId:ids[0]}).code==='TALEP_DURUMU'&&S('IST-01').ayr===1);
T('son ürün',A('personel.ist1','talepOnayla',{istekId:id(),talepId:ids[1]}).ok);
const o3=A('mudur.ist1','talepOnayla',{istekId:id(),talepId:ids[2]});T('stok yok engeli',!o3.ok&&o3.code==='AYIRMA_STOK_YOK');
s=S('IST-01');T('0/2',s.sat===0&&s.ayr===2);
T('satış engeli',!A('personel.ist1','stokCikis',{istekId:id(),urunKodu:kod,lokasyonId:'IST-01',rafId:'IST-01-AYRILMIS',miktar:1,birim:'ADET',tur:'SATIS_CIKIS'}).ok);
for(const [i,p] of [['stokGiris',{tur:'GIRIS',miktar:1,birim:'ADET'}],['sayimGir',{sayilanMiktar:0}]]){const r=A('mudur.ist1',i,{istekId:id(),urunKodu:kod,lokasyonId:'IST-01',rafId:'IST-01-AYRILMIS',...p});T(i+' ayr rafı',r.code==='AYRILMIS_RAF');}
let r=A('mudur.ist1','transferBaslat',{istekId:id(),urunKodu:kod,kaynakLokasyonId:'IST-01',kaynakRafId:'IST-01-AYRILMIS',hedefLokasyonId:'IST-02',miktar:1,birim:'ADET'});T('transfer ayr '+r.code,r.code==='AYRILMIS_RAF');
T('raf listede yok',!JSON.stringify(A('personel.ist1','anaVeri').data.raflar).includes('AYRILMIS'));
T('teslim gönderen yapamaz',!A('personel.ist2','talepTeslim',{istekId:id(),talepId:ids[0]}).ok);
T('depo teslim edemez',A('depo.ist1','talepTeslim',{istekId:id(),talepId:ids[0]}).code==='YETKISIZ');
T('teslim',A('personel.ist1','talepTeslim',{istekId:id(),talepId:ids[0]}).ok);s=S('IST-01');T('0/1',s.sat===0&&s.ayr===1);
T('iptal/geri al',A('personel.ist1','talepIptal',{istekId:id(),talepId:ids[1]}).ok);s=S('IST-01');T('1/0',s.sat===1&&s.ayr===0);
T('neden zorunlu',!A('personel.ist1','talepReddet',{istekId:id(),talepId:ids[2]}).ok);
T('red',A('personel.ist1','talepReddet',{istekId:id(),talepId:ids[2],neden:'Ürün hasarlı'}).ok&&S('IST-01').sat===1);
T('biten tekrar iptal olmaz',!A('personel.ist1','talepIptal',{istekId:id(),talepId:ids[2]}).ok);
for(const [ad,p] of [['kendi',{kaynakLokasyonId:'IST-02'}],['merkez',{kaynakLokasyonId:'MRK-01'}],['ad',{musteriAd:'Ali'}],['tel',{musteriTel:'123'}],['başkası adına',{isteyenLokasyonId:'ANK-01'}]])T('red '+ad,!A('personel.ist2','talepOlustur',{istekId:id(),urunKodu:kod,kaynakLokasyonId:'IST-01',isteyenLokasyonId:'IST-02',musteriAd:'Ali Can',musteriTel:'05321234567',...p}).ok);
T('formül metni',(()=>{const q=A('personel.ist2','talepOlustur',{istekId:id(),urunKodu:kod,kaynakLokasyonId:'IST-01',isteyenLokasyonId:'IST-02',musteriAd:'=A1 B',musteriTel:'05321234567'});return q.ok&&A('personel.ist2','talepIptal',{istekId:id(),talepId:q.data.talepId}).ok})());
T('denetçi/online kapalı',A('denetci','talepListesi').code==='YETKISIZ'&&!A('denetci','talepOnayla',{}).ok);
// alternatif + mesafe
A('personel.ist1','stokCikis',{istekId:id(),urunKodu:kod,lokasyonId:'IST-01',rafId:'IST-01-S-01',miktar:1,birim:'ADET',tur:'SATIS_CIKIS',benzerOnay:true});
let d=A('personel.ist1','urunDurumu',{urunKodu:kod}).data;console.log(JSON.stringify(d.benzerler.map(b=>[b.urunAdi,b.beden,b.renk,b.subemde])),JSON.stringify(d.digerleri.slice(0,5)));
T('alternatif 3, aynı beden',d.miktar===0&&d.benzerler.length===3&&d.benzerler.every(b=>b.beden==='M'&&b.subemde>0));
T('en yakın IST-02',d.digerleri[0].lokasyonId==='IST-02'&&d.digerleri[0].sure==='Bugün teslim');T('depo 2 iş günü',d.digerleri.find(x=>x.merkezDepo).sure==='2 iş günü');
T('stok varsa öneri yok',A('personel.ist2','urunDurumu',{urunKodu:kod}).data.benzerler.length===0);
T('başka şube seçilemez',A('personel.ist1','urunDurumu',{urunKodu:kod,lokasyonId:'ANK-01'}).data.lokasyonId==='IST-01');
// transfer önerisi
d=A('admin','transferOnerileri').data;d.oneriler.forEach(o=>console.log(o.urunKodu,o.kaynakAdi,o.kaynakStok,'→',o.hedefAdi,o.hedefStok,'x',o.miktar,o.km,o.sure));
T('öneri: IST-01',d.oneriler.some(o=>o.urunKodu===kod&&o.hedef==='IST-01'));
T('ilgisiz şube öneriyi görmez',A('personel.kay1','transferOnerileri').data.oneriler.every(o=>o.hedef==='KAY-01'||o.kaynak==='KAY-01'));
const o=d.oneriler.find(o=>o.hedef==='IST-01'&&o.urunKodu===kod);const rf=A('admin','stokSorgula',{urunKodu:kod}).data.satirlar.filter(s=>s.lokasyonId===o.kaynak&&s.satilabilir).sort((a,b)=>b.miktar-a.miktar)[0];
r=A('admin','transferBaslat',{istekId:id(),urunKodu:kod,kaynakLokasyonId:o.kaynak,kaynakRafId:rf.rafId,hedefLokasyonId:'IST-01',miktar:o.miktar,birim:'ADET'});T('öneriden transfer '+r.message,r.ok);
T('yoldaki önerilmez',!A('admin','transferOnerileri').data.oneriler.some(o=>o.hedef==='IST-01'&&o.urunKodu===kod));
r=A('admin','tutarlilikKontrol').data;console.log(JSON.stringify(r).slice(0,200));
c.magazaKurulum();c.magazaKurulum();
console.log('OK',ok,'HATA',no);
