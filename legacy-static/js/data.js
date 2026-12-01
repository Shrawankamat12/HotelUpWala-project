const CITIES=['Delhi','Goa','Mumbai','Jaipur','Manali','Shimla','Agra','Bengaluru'];
const CATS=[['Luxury','fa-crown'],['Budget','fa-wallet'],['Resorts','fa-umbrella-beach'],['Business','fa-briefcase'],['Family','fa-people-roof'],['Couple Friendly','fa-heart']];
const img=(s,w=800,h=520)=>`https://picsum.photos/seed/${s}/${w}/${h}`;
const ROOMS=[{id:'r1',name:'Standard Room',bed:'1 Queen Bed',guests:2,size:'260 sq ft',bf:false,m:1},{id:'r2',name:'Deluxe Room',bed:'1 King Bed',guests:3,size:'340 sq ft',bf:true,m:1.3},{id:'r3',name:'Executive Suite',bed:'King Bed + Sofa Bed',guests:4,size:'520 sq ft',bf:true,m:1.8}];
const mk=(id,name,city,cat,stars,rating,reviews,price,disc,fac,addr,couple=false)=>({id,name,city,cat,stars,rating,reviews,price,disc,fac,couple,address:addr+', '+city,
 images:[1,2,3].map(i=>img(`hotel${id}x${i}`)),cancel:'Free cancellation up to 24 hours before check-in',
 desc:`${name} offers refined comfort in the heart of ${city}, with warm hospitality, thoughtfully designed rooms and easy access to the city's best sights and dining.`,
 highlights:['Prime central location','Award-winning dining','24x7 front desk','Complimentary airport assistance'],rooms:ROOMS.map(r=>({...r,price:Math.round(price*r.m/100)*100}))});
const HOTELS=[
mk(1,'The Imperial Heritage','Delhi','Luxury',5,9.2,2410,14500,20,['Pool','Wi-Fi','Breakfast','Spa'],'Janpath, Connaught Place',true),
mk(2,'Aerocity Business Inn','Delhi','Business',4,8.6,1320,6200,15,['Wi-Fi','Breakfast','Gym']  ,'Aerocity, IGI Airport Road'),
mk(3,'Sunset Bay Resort','Goa','Resorts',5,9.0,1890,11800,25,['Pool','Wi-Fi','Breakfast','Beach'],'Candolim Beach Road',true),
mk(4,'Palm Grove Budget Stay','Goa','Budget',3,8.1,960,2400,10,['Wi-Fi','Breakfast'],'Calangute-Baga Road'),
mk(5,'Marine Drive Grand','Mumbai','Luxury',5,9.1,3120,16900,18,['Pool','Wi-Fi','Breakfast','Spa'],'Netaji Subhash Road, Marine Drive',true),
mk(6,'Bandra Urban Suites','Mumbai','Business',4,8.4,1105,7400,12,['Wi-Fi','Gym','Breakfast'],'Linking Road, Bandra West'),
mk(7,'Rambagh Palace Haveli','Jaipur','Luxury',5,9.4,2760,18500,22,['Pool','Wi-Fi','Breakfast','Spa'],'Bhawani Singh Road',true),
mk(8,'Pink City Family Resort','Jaipur','Family',4,8.5,1450,5600,20,['Pool','Wi-Fi','Breakfast','Kids Club'],'Amer Road'),
mk(9,'Himalayan Snow Lodge','Manali','Resorts',4,8.8,1230,5200,15,['Wi-Fi','Breakfast','Bonfire'],'Old Manali Road',true),
mk(10,'Mall Road Mountain Retreat','Shimla','Family',3,8.2,870,3600,10,['Wi-Fi','Breakfast'],'The Mall Road'),
mk(11,'Taj View Heritage','Agra','Luxury',5,9.0,2050,12900,20,['Pool','Wi-Fi','Breakfast','Spa'],'Taj East Gate Road',true),
mk(12,'Indiranagar Tech Hotel','Bengaluru','Business',4,8.7,1680,6800,14,['Pool','Wi-Fi','Breakfast','Gym'],'100 Feet Road, Indiranagar'),
mk(13,'Garden City Budget Inn','Bengaluru','Budget',3,7.9,740,2200,8,['Wi-Fi'],'MG Road')];
HOTELS.forEach(h=>{h.free=h.id%3!==0;h.disp=Math.round(h.price*(1-h.disc/100));h.rooms.forEach(r=>r.disp=Math.round(r.price*(1-h.disc/100)))});
const COUPONS=[['HOTEL10','Flat 10% off on your booking'],['WELCOME15','15% off for new users (demo - not applicable)'],['WEEKEND20','20% off weekend stays (demo - not applicable)']];
const REVIEWS=[['Aarav Sharma','Spotless rooms and superb staff. Booking was seamless!',5],['Priya Nair','Loved the view and the breakfast. Great value for money.',5],['Rohit Verma','Smooth check-in and excellent location. Will book again.',4]];
/* ---- Multi-vendor layer ---- */
const VENDORS=[['Heritage Hospitality Pvt Ltd','Delhi',9.1,'Operates premium heritage and city properties with 25+ years of experience.'],['Coastal Stays Group','Goa',8.9,'Beachside resorts and guesthouses across the Konkan coast.'],['Metro Urban Hotels','Mumbai',8.7,'Business-focused hotels in India\'s top metros.'],['Royal Rajputana Resorts','Jaipur',9.3,'Palace-style stays and family resorts in Rajasthan.'],['Himalayan Retreats Co.','Manali',8.6,'Mountain lodges and retreats in Himachal Pradesh.'],['Sunrise Hospitality LLP','Bengaluru',8.8,'Modern hotels for business and leisure travellers.']].map((v,i)=>({id:'VEND00'+(i+1),name:v[0],loc:v[1],rating:v[2],about:v[3],status:'approved'}));
const vendor=h=>VENDORS.find(v=>v.id==h.vendorId);
REVIEWS.push(['Neha Kapoor','Great service and a beautiful property. Highly recommended.',5],['Karan Mehta','Clean rooms, decent food. Slightly crowded at breakfast.',4],['Sneha Iyer','Perfect for a family trip. Kids loved the place!',5]);
CATS.push(['Boutique','fa-gem'],['Beach Resorts','fa-water']);
HOTELS[2].cat='Beach Resorts';HOTELS[8].cat='Boutique';
HOTELS.forEach(h=>{h.vendorId=VENDORS[((h.id-1)>>1)%6].id;h.status=h.id==13?'pending':'approved';h.cin='2:00 PM';h.cout='11:00 AM';
 h.ptype={Resorts:'Resort','Beach Resorts':'Resort',Boutique:'Boutique Hotel',Budget:'Budget Inn'}[h.cat]||'Hotel';
 if(['Luxury','Business','Resorts','Beach Resorts'].includes(h.cat))h.fac.push('Restaurant');
 h.rv=[0,1,2,3].map(i=>REVIEWS[(i+h.id)%REVIEWS.length]);
 h.rooms.forEach(r=>{r.uid='ROOM'+String(h.id).padStart(3,'0')+r.id.slice(1);r.avail=2+(h.id+Math.round(r.m*3))%6})});
const ALL_HOTELS=[...HOTELS];HOTELS.splice(0,HOTELS.length,...ALL_HOTELS.filter(h=>h.status=='approved')); /* only approved hotels are customer-visible */
