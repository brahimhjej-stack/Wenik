import Membership from '../components/Membership';
import CustomerHomeExperience from '../components/CustomerHomeExperience';
import AreaPicker from '../components/AreaPicker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { loadPartnerDirectory } from '../lib/partners';
import { useEffect,useRef,useState } from 'react';
import { AppState,Alert,Linking,ActivityIndicator,Image,Pressable,ScrollView,StyleSheet,Text,View,Platform,useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Session } from '@supabase/supabase-js';
import Partners from './partners'; import Rewards from './rewards'; import Wins from './wins'; import Iza from './iza'; import CustomerQr from './qr'; import Me from './me';
import Auth from '../components/Auth'; import { supabase } from '../lib/supabase';

const C={bg:'#ffffff',panel:'#fff',line:'rgba(92,55,110,.12)',text:'#18141d',muted:'#77717e',purple:'#7900d9',pink:'#dc008d',orange:'#ff7111',yellow:'#ffb900'};
type Screen='home'|'partners'|'rewards'|'wins'|'iza'|'qr'|'me';
const nav:[Screen,string][]=[['home','HOME'],['partners','PARTNERS'],['qr','WEN QR'],['wins','GIFTS'],['me','ME']];

function BottomNav({screen,setScreen,unread}:{screen:Screen,setScreen:(x:Screen)=>void,unread:number}){
 const insets=useSafeAreaInsets();
 return <View style={[s.navSafe,{paddingBottom:Math.max(insets.bottom,12)+8}]}> <View style={s.nav}>{nav.map(([id,label])=>{
  const on=screen===id;
  return <Pressable key={id} style={[s.navItem,on&&s.navActive]} onPress={()=>setScreen(id)}>
   <View style={{alignItems:'center'}}><Text style={{fontSize:23,color:on?'#7900d9':'#83798d',marginBottom:4}}>{({home:'⌂',partners:'▦',qr:'▣',wins:'♔',me:'○'} as Record<string,string>)[id]}</Text><Text style={[s.navLabel,on&&s.navOn]}>{label}</Text>{id==='me'&&unread>0?<Text style={s.unread}>{unread>99?'99+':unread}</Text>:null}</View>
  </Pressable>})}</View></View>
}

function NotificationBell({unread,onPress}:{unread:number,onPress:()=>void}){return <Pressable accessibilityLabel="Notifications" onPress={onPress} style={s.bell}><Text style={s.bellIcon}>🔔</Text>{unread>0?<Text style={s.bellBadge}>{unread>99?'99+':unread}</Text>:null}</Pressable>}

function Brand(){
 return <View style={s.brandHero}><LinearGradient colors={['#111','#777','#f5f5f5']} start={{x:0,y:0}} end={{x:0,y:1}} style={s.brandBackdrop}><Image source={{uri:'https://raw.githubusercontent.com/brahimhjej-stack/Wenik/main/wenik-logo-final.png'}} style={s.brandLogo} resizeMode="contain" /></LinearGradient></View>
}

function Promo(){const messages=['WENIK — WIN MORE. DISCOVER MORE.','NEW PARTNERS. NEW BENEFITS. EVERY DAY.','YOUR NEXT WIN COULD BE CLOSER THAN YOU THINK.','CONTACT US — WE’D LOVE TO HEAR FROM YOU.','DISCOVER • SAVE • WIN WITH WENIK'];const [i,setI]=useState(1);useEffect(()=>{const t=setInterval(()=>setI(x=>(x+1)%messages.length),4200);return()=>clearInterval(t)},[]);return <LinearGradient colors={['#a96bf1','#ef8ec8','#ffd77a']} start={{x:0,y:0}} end={{x:1,y:0}} style={s.promo}><Text style={s.promoDot}>●</Text><Text numberOfLines={1} style={s.promoText}>{messages[i]}</Text></LinearGradient>}

function Hero(){
 return <LinearGradient colors={['#170526','#42066f','#7900d9']} start={{x:0,y:0}} end={{x:1,y:1}} style={s.hero}>
  <LinearGradient colors={[C.purple,C.pink,C.orange,C.yellow]} start={{x:0,y:0}} end={{x:1,y:0}} style={s.heroLine}/>
  <Text style={s.eyebrow}>YOUR WENIK</Text>
  <Text style={s.title}>Everything starts here.</Text>
  <Text style={s.copy}>Discover partners, unlock benefits and keep your next win close.</Text><View style={s.heroPill}><Text style={s.heroPillText}>WIN • DISCOVER • SAVE</Text></View>
 </LinearGradient>
}

function Home(){
 const [membershipRefresh,setMembershipRefresh]=useState(0);
 const scrollRef=useRef<ScrollView>(null);
 const adScroll=useRef<ScrollView>(null);const {width:windowWidth}=useWindowDimensions();const adWidth=windowWidth-28;const [adIndex,setAdIndex]=useState(0);

 const [screen,setScreenState]=useState<Screen>('home'),[profile,setProfile]=useState<any>(null),[unread,setUnread]=useState(0),[homePartners,setHomePartners]=useState<any[]>([]),[homePartnersLoading,setHomePartnersLoading]=useState(true),[partnerArea,setPartnerArea]=useState(''),[partnerCategory,setPartnerCategory]=useState('ALL'),[featured,setFeatured]=useState<any[]>([]),[refreshing,setRefreshing]=useState(false),[directPartnerId,setDirectPartnerId]=useState<string|null>(null),[directCategory,setDirectCategory]=useState('All');
 function setScreen(next:Screen){if(next!=='partners')setDirectCategory('All');setScreenState(next);}
 useEffect(()=>{if(featured.length<2)return;const timer=setInterval(()=>setAdIndex(i=>{const next=(i+1)%featured.length;adScroll.current?.scrollTo({x:next*adWidth,animated:true});return next}),30000);return()=>clearInterval(timer)},[featured,adWidth]);
 useEffect(()=>{if(featured[adIndex]?.id)supabase.rpc('track_customer_home_ad_impression',{p_ad_id:featured[adIndex].id}).then(()=>{})},[featured,adIndex]);
 async function openAd(ad:any){if(!ad.cta_url)return;const target=String(ad.cta_url).trim();if(!/^https?:\/\//i.test(target))return;supabase.rpc('track_customer_home_ad_click',{p_ad_id:ad.id}).then(()=>{});Linking.openURL(target).catch(()=>Alert.alert('WENIK','Could not open this link.'));}
 async function refresh(){const [p,u]=await Promise.all([supabase.rpc('customer_my_profile'),supabase.rpc('customer_my_inbox',{p_limit:50})]);if(!p.error)setProfile(Array.isArray(p.data)?p.data[0]:p.data);if(!u.error)setUnread((u.data||[]).filter((x:any)=>!x.seen_at).length)}
 useEffect(()=>{if(screen!=='home')refresh()},[screen]);
 const homeRefreshBusy=useRef(false);
 async function refreshHome(force=false){
  if(homeRefreshBusy.current)return;
  homeRefreshBusy.current=true;setRefreshing(true);
  try{
   const [p,u,partners,ads,pts]=await Promise.all([supabase.rpc('customer_my_profile'),supabase.rpc('customer_my_inbox',{p_limit:50}),loadPartnerDirectory({force}),supabase.from('customer_home_ads').select('*').eq('is_active',true).order('sort_order').limit(30),supabase.rpc('wenik_customer_points_balance_exact')]);
   if(!p.error)setProfile(Array.isArray(p.data)?p.data[0]:p.data);
   if(!u.error)setUnread((u.data||[]).filter((x:any)=>!x.seen_at).length);
   if(!partners.error)setHomePartners(partners.data||[]);
   if(!ads.error)setFeatured((ads.data||[]).filter((x:any)=>x.image_url));
   if(!pts.error)setLivePoints(Number(pts.data??0));
  }finally{setMembershipRefresh(v=>v+1);homeRefreshBusy.current=false;setHomePartnersLoading(false);setRefreshing(false)}
 }
 useEffect(()=>{
  if(screen==='home')refreshHome();
  const sub=AppState.addEventListener('change',state=>{if(state==='active'&&screen==='home')refreshHome(true)});
  return()=>sub.remove();
 },[screen]);
 const clean=(v:any)=>String(v??'').trim();
 const partnerAreas=Array.from(new Set(homePartners.map((p:any)=>clean(p.area)).filter(Boolean))).sort((a,b)=>a.localeCompare(b)).slice(0,12) as string[];
 const partnerCategories=['ALL',...Array.from(new Set(homePartners.map((p:any)=>clean(p.category)).filter(Boolean))).sort((a,b)=>a.localeCompare(b))] as string[];
 const visibleHomePartners=homePartners.filter((p:any)=>(!partnerArea||clean(p.area)===partnerArea)&&(partnerCategory==='ALL'||clean(p.category)===partnerCategory)).slice(0,4);
 const profilePoints=profile?.points_balance??profile?.points;
 const [livePoints,setLivePoints]=useState<number|null>(null);
 useEffect(()=>{let active=true;if(screen==='home')return;supabase.rpc('wenik_customer_points_balance_exact').then(({data,error})=>{if(active&&!error)setLivePoints(Number(data??0))});return()=>{active=false}},[screen]);
 const points=livePoints??profilePoints??0;
 let body;
 if(screen==='partners')body=<Partners initialCategory={directCategory} initialPartnerId={directPartnerId} onInitialPartnerOpened={()=>setDirectPartnerId(null)}/>;else if(screen==='rewards')body=<Rewards/>;else if(screen==='wins')body=<Wins/>;else if(screen==='iza')body=<Iza/>;else if(screen==='qr')body=<CustomerQr/>;else if(screen==='me')body=<Me/>;else body=<CustomerHomeExperience name={String(profile?.first_name||'')} points={Number(points)} partners={homePartners} featured={featured} loading={homePartnersLoading} refreshing={refreshing} unread={unread} membershipRefresh={membershipRefresh} onView={setScreen} onPartner={id=>{setDirectPartnerId(id);setScreen('partners')}} onRefresh={()=>void refreshHome(true)} onAd={ad=>void openAd(ad)} onBalance={setLivePoints}/>;
 return <View style={s.shell}>{body}<BottomNav screen={screen} setScreen={setScreen} unread={unread}/></View>
}

export default function Index(){
 const [session,setSession]=useState<Session|null|undefined>(undefined);
 useEffect(()=>{supabase.auth.getSession().then(({data})=>setSession(data.session));const {data}=supabase.auth.onAuthStateChange((_e,n)=>setSession(n));return()=>data.subscription.unsubscribe()},[]);
 if(session===undefined)return <View style={s.loading}><ActivityIndicator size="large"/><Text style={s.loadingText}>WENIK</Text></View>;
 return session?<Home/>:<Auth/>
}

const s=StyleSheet.create({
 shell:{flex:1,backgroundColor:C.bg},safe:{flex:1,backgroundColor:C.bg},page:{paddingHorizontal:14,paddingTop:8,paddingBottom:120},
 loading:{flex:1,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'},loadingText:{color:'#18141d',fontWeight:'900',letterSpacing:3,marginTop:12},
 refreshBtn:{width:42,height:42,borderRadius:21,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(92,55,110,.10)'},refreshIcon:{color:'#7900d9',fontSize:22,fontWeight:'900'},homeTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},bell:{width:42,height:42,borderRadius:21,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(92,55,110,.10)'},bellIcon:{fontSize:18},bellBadge:{position:'absolute',top:-4,right:-4,minWidth:18,height:18,borderRadius:9,backgroundColor:'#dc008d',color:'#fff',fontSize:9,fontWeight:'900',textAlign:'center',lineHeight:18,paddingHorizontal:4},brandHero:{flex:1,alignItems:'center',justifyContent:'center',marginHorizontal:8,marginBottom:10},brandBackdrop:{width:150,height:88,borderRadius:20,alignItems:'center',justifyContent:'center',overflow:'hidden'},brandLogo:{width:82,height:82,borderRadius:41},
 promo:{height:48,borderRadius:18,marginBottom:12,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:10},promoDot:{color:'#ffb900',fontSize:18},promoText:{flex:1,color:'#fff',fontSize:12,fontWeight:'900',letterSpacing:.8},hero:{borderRadius:26,padding:22,overflow:'hidden',borderWidth:1,borderColor:'rgba(255,255,255,.08)'},heroLine:{position:'absolute',top:0,left:0,right:0,height:3},
 eyebrow:{fontSize:11,letterSpacing:2,color:'#fff',fontWeight:'800'},title:{color:'#fff',fontSize:30,fontWeight:'900',letterSpacing:-1,marginTop:6},copy:{color:'rgba(255,255,255,.92)',fontSize:13,lineHeight:20,marginTop:5},heroPill:{alignSelf:'flex-start',marginTop:14,borderWidth:1,borderColor:'rgba(255,255,255,.35)',borderRadius:16,paddingVertical:7,paddingHorizontal:12},heroPillText:{color:'#fff',fontSize:9,fontWeight:'900',letterSpacing:1.4},quickRow:{flexDirection:'row',gap:7,marginTop:12},quick:{flex:1,minHeight:82,backgroundColor:'#fff',borderRadius:19,alignItems:'center',justifyContent:'center',paddingHorizontal:3},quickIcon:{fontSize:21,marginBottom:7},quickText:{color:'#211b25',fontSize:8,fontWeight:'900',textAlign:'center'},dashHead:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginTop:20,marginBottom:10},dashHeadSub:{color:'#99929f',fontSize:10,fontWeight:'700',marginTop:2},dashTrack:{gap:10,paddingRight:14},dashCard:{width:280,minHeight:130,backgroundColor:'#fff',borderRadius:24,padding:17,borderWidth:1,borderColor:'rgba(92,55,110,.09)'},dashTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},dashIconBox:{width:43,height:43,borderRadius:14,backgroundColor:'#fff1f7',alignItems:'center',justifyContent:'center'},dashIcon:{fontSize:22},dashAction:{color:'#7900d9',fontSize:9,fontWeight:'900',letterSpacing:1},dashKicker:{color:'#dc008d',fontSize:9,fontWeight:'900',letterSpacing:1.2},dashValue:{color:'#18141d',fontSize:31,fontWeight:'900',marginTop:2},dashTitle:{color:'#18141d',fontSize:18,fontWeight:'900',marginTop:4},dashSub:{color:'#77717e',fontSize:11,fontWeight:'700',lineHeight:15,marginTop:4},rewardWrap:{marginTop:12,backgroundColor:'#fff',borderRadius:24,padding:15,flexDirection:'row',alignItems:'center',gap:12},rewardIcon:{width:48,height:48,borderRadius:15,backgroundColor:'#fff1f7',alignItems:'center',justifyContent:'center'},rewardKicker:{color:'#8d8490',fontSize:9,fontWeight:'900',letterSpacing:1.2},rewardTitle:{color:'#211b25',fontSize:17,fontWeight:'900',marginTop:1},rewardSub:{color:'#8d8490',fontSize:9,fontWeight:'700',marginTop:2},rewardAction:{color:'#7900d9',fontSize:15,fontWeight:'900'},featureHead:{marginTop:22,marginBottom:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},featureTitle:{color:'#18141d',fontSize:21,fontWeight:'900'},featureSwipe:{color:'#8d8490',fontSize:12,fontWeight:'800'},featureScroll:{borderRadius:24},featureSlide:{width:340,height:170,borderRadius:24,overflow:'hidden',marginRight:10,backgroundColor:'#2a123b'},featureImage:{width:'100%',height:'100%',resizeMode:'contain'},featureOverlay:{position:'absolute',left:0,right:0,bottom:0,padding:16,paddingTop:42},featureGift:{color:'#fff',fontSize:19,fontWeight:'900',marginTop:3},featureCard:{height:170,borderRadius:24,padding:20,justifyContent:'center',alignItems:'center'},featureBadge:{alignSelf:'flex-start',backgroundColor:'rgba(255,255,255,.92)',borderRadius:999,paddingHorizontal:9,paddingVertical:5,marginBottom:7},featureBadgeText:{color:'#7900d9',fontSize:8,fontWeight:'900',letterSpacing:1},featureCta:{marginTop:9,flexDirection:'row',alignItems:'center',gap:8},featureCtaText:{color:'#fff',fontSize:9,fontWeight:'900',letterSpacing:1},featureCtaArrow:{color:'#ffb900',fontSize:15,fontWeight:'900'},featureKicker:{color:'#fff',fontSize:11,fontWeight:'900',letterSpacing:3},featureBig:{color:'#ff66d0',fontSize:25,fontWeight:'900',marginTop:8},featureSub:{color:'rgba(255,255,255,.8)',fontSize:11,marginTop:6},partnerHead:{marginTop:22,marginBottom:8,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},partnerBox:{backgroundColor:'#fff',borderRadius:25,padding:16,borderWidth:1,borderColor:'rgba(92,55,110,.10)'},partnerBoxTitle:{color:'#18141d',fontSize:16,fontWeight:'900'},partnerBoxSub:{color:'#8d8490',fontSize:11,marginTop:3},homeFilterRow:{gap:8,paddingVertical:7,paddingRight:8},homeFilter:{backgroundColor:'#f5f2f7',borderRadius:18,paddingHorizontal:13,paddingVertical:9,borderWidth:1,borderColor:'rgba(92,55,110,.06)'},homeFilterOn:{backgroundColor:'#7900d9'},homeFilterText:{color:'#77717e',fontSize:9,fontWeight:'900'},homeFilterTextOn:{color:'#fff'},backTop:{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:9,backgroundColor:'#fff',borderRadius:999,paddingVertical:10,paddingHorizontal:15,marginTop:6,marginBottom:6,borderWidth:1,borderColor:'rgba(92,55,110,.10)'},backTopArrow:{color:'#dc008d',fontSize:17,fontWeight:'900'},backTopText:{color:'#18141d',fontSize:9,fontWeight:'900',letterSpacing:1},backTopSub:{color:'#99929f',fontSize:8,fontWeight:'800',letterSpacing:1.5,marginTop:1},winHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:22,marginBottom:10},winHeadSub:{color:'#77717e',fontSize:11,fontWeight:'700',marginTop:3},winSee:{color:'#7900d9',fontSize:10,fontWeight:'900'},winCard:{borderRadius:26,overflow:'hidden',marginBottom:12},winGradient:{padding:22,minHeight:205,justifyContent:'flex-end',overflow:'hidden'},winGlow:{position:'absolute',width:180,height:180,borderRadius:90,backgroundColor:'rgba(255,210,28,.18)',right:-45,top:-55},winEye:{color:'#ffb900',fontSize:10,fontWeight:'900',letterSpacing:2},winBig:{color:'#fff',fontSize:27,fontWeight:'900',maxWidth:'80%',marginTop:5},winCopy:{color:'rgba(255,255,255,.82)',fontSize:12,lineHeight:18,maxWidth:'82%',marginTop:7},winButton:{marginTop:17,backgroundColor:'#fff',borderRadius:999,paddingVertical:11,paddingHorizontal:15,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:14},winButtonText:{color:'#3a153f',fontSize:10,fontWeight:'900',letterSpacing:.7},winArrow:{color:'#dc008d',fontSize:16,fontWeight:'900'},skeleton:{overflow:'hidden'},skeletonBlock:{backgroundColor:'#eeeaf1'},skeletonLine:{height:11,borderRadius:6,backgroundColor:'#eeeaf1',marginHorizontal:10,marginTop:10},skeletonLineSmall:{height:9,width:'55%',borderRadius:5,backgroundColor:'#f2eff4',marginHorizontal:10,marginTop:6,marginBottom:10},homeEmpty:{width:'100%',backgroundColor:'#faf8fb',borderRadius:16,padding:18,alignItems:'center'},homeEmptyText:{color:'#77717e',fontSize:12,fontWeight:'700'},homePartnerGrid:{flexDirection:'row',flexWrap:'wrap',gap:9,marginTop:14},homePartnerCard:{width:'48.5%',borderRadius:19,borderWidth:1,borderColor:'rgba(92,55,110,.10)',backgroundColor:'#fff',overflow:'hidden'},homePartnerVisual:{position:'relative',overflow:'hidden'},homePartnerShade:{position:'absolute',left:0,right:0,top:0,bottom:0},partnerMiniBadge:{position:'absolute',top:8,left:8,backgroundColor:'rgba(255,255,255,.94)',borderRadius:999,paddingHorizontal:7,paddingVertical:4},partnerMiniBadgeText:{color:'#7900d9',fontSize:7,fontWeight:'900',letterSpacing:.8},homePartnerBody:{paddingHorizontal:11,paddingTop:10,paddingBottom:12},partnerMetaRow:{flexDirection:'row',alignItems:'center',marginTop:2},metaDot:{color:'#c6bec9',fontSize:9,marginHorizontal:4},homePartnerArea:{color:'#99929f',fontSize:9,fontWeight:'700',flexShrink:1},partnerExplore:{color:'#7900d9',fontSize:8,fontWeight:'900',letterSpacing:.5,marginTop:8},homePartnerImage:{width:'100%',height:112,resizeMode:'cover'},homeLogoWrap:{height:112,backgroundColor:'#f5eaff',alignItems:'center',justifyContent:'center'},homeLogoText:{color:'#7900d9',fontSize:21,fontWeight:'900'},homePartnerName:{color:'#18141d',fontSize:13,fontWeight:'900',lineHeight:17,minHeight:34},homePartnerMeta:{color:'#8d8490',fontSize:9,marginTop:3},viewAll:{marginTop:12,borderRadius:15,borderWidth:1,borderColor:'rgba(92,55,110,.14)',paddingVertical:12,alignItems:'center'},viewAllText:{color:'#6f35e8',fontSize:10,fontWeight:'900',letterSpacing:.8},
 sectionHead:{marginTop:24,marginHorizontal:2,marginBottom:8},sectionTitle:{color:'#18141d',fontSize:18,fontWeight:'900',letterSpacing:.2},
 pointsCard:{borderRadius:22,padding:18,borderWidth:1,borderColor:C.line,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 pointsLabel:{color:'#8d8490',fontSize:11,fontWeight:'900',letterSpacing:1.7},pointsValue:{color:'#18141d',fontSize:34,fontWeight:'900',marginTop:2},
 action:{borderRadius:14,paddingVertical:11,paddingHorizontal:15},actionText:{color:'#fff',fontSize:11,fontWeight:'900',letterSpacing:.7},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:10},tile:{width:'48.5%',minHeight:128,backgroundColor:'#fff',borderWidth:1,borderColor:C.line,borderRadius:22,padding:17,justifyContent:'flex-end'},
 tileKicker:{color:C.purple,fontSize:10,fontWeight:'900',letterSpacing:1.6,marginBottom:8},tileTitle:{color:'#18141d',fontSize:18,fontWeight:'900'},tileSub:{color:C.muted,fontSize:12,marginTop:5,lineHeight:17},
 navSafe:{backgroundColor:'#fff',paddingBottom:20},nav:{marginHorizontal:9,marginBottom:4,backgroundColor:'rgba(255,255,255,.96)',borderWidth:1,borderColor:'rgba(90,65,100,.10)',borderRadius:22,padding:7,flexDirection:'row',minHeight:62},
 navItem:{flex:1,alignItems:'center',justifyContent:'center',borderRadius:14,paddingVertical:9,paddingHorizontal:1},navActive:{backgroundColor:'rgba(239,21,157,.10)',borderWidth:1,borderColor:'rgba(143,36,255,.08)'},navLabel:{color:'#41364b',fontSize:11,fontWeight:'900'},navOn:{color:'#6f35e8'},
 unread:{position:'absolute',right:-9,top:-10,backgroundColor:C.pink,color:'#fff',fontSize:7,fontWeight:'900',minWidth:16,height:16,borderRadius:8,textAlign:'center',lineHeight:16,paddingHorizontal:2}
});
