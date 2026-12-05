import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Animated, Easing, Image, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useEventListener, useVideoPlayer, VideoView} from 'expo-video';
import {GmailEnvelopeIcon} from './GmailEnvelopeIcon';
import {DEFAULT_OPENING_TAGLINE, DEFAULT_SAFE_AUTH_ERROR_MESSAGE, sanitizeOpeningTagline, sanitizeSafeAuthErrorMessage} from '../../types/opening';
import type {OpeningScreenProps} from '../../types/opening';
import {DEMO_MEEI_CHOREOGRAPHY as C} from '../../data/demoMotionChoreography';

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  tagline=DEFAULT_OPENING_TAGLINE,
  isAuthenticating=false,
  authErrorMessage=null,
  onPressGmailSignIn,
  onClearAuthError,
}) => {
  const insets=useSafeAreaInsets();
  const {width}=useWindowDimensions();
  const [loading,setLoading]=useState(false);
  const [introFinished,setIntroFinished]=useState(false);
  const introOpacity=useRef(new Animated.Value(1)).current;
  const introEnded=useRef(false);
  const introPlayer=useVideoPlayer(require('../../../assets/meei-opening-intro.mp4'),player=>{
    player.loop=false;
    player.muted=false;
  });
  const [localError,setLocalError]=useState<string|null>(null);
  const morph=useRef(new Animated.Value(0)).current;
  const deckY=useRef(new Animated.Value(60)).current;
  const deckOpacity=useRef(new Animated.Value(0)).current;
  const collapse=useRef(new Animated.Value(0)).current;
  const revealOpacity=useRef(new Animated.Value(0)).current;
  const revealY=useRef(new Animated.Value(28)).current;
  const ctaScale=useRef(new Animated.Value(.92)).current;
  const sequence=useRef<Animated.CompositeAnimation|null>(null);
  const timers=useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers=useCallback(()=>{
    timers.current.forEach(clearTimeout);
    timers.current=[];
  },[]);

  const runChoreography=useCallback(()=>{
    sequence.current?.stop();
    clearTimers();
    morph.setValue(0);
    deckY.setValue(60);
    deckOpacity.setValue(0);
    collapse.setValue(0);
    revealOpacity.setValue(0);
    revealY.setValue(28);
    ctaScale.setValue(.92);
    const {emblemMorph,verticalDeck,gridCollapse,brandReveal}=C.stageDurationsMs;
    const animation=Animated.sequence([
      Animated.timing(morph,{toValue:1,duration:emblemMorph,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      Animated.parallel([
        Animated.timing(deckOpacity,{toValue:1,duration:Math.round(verticalDeck*.55),easing:Easing.out(Easing.quad),useNativeDriver:true}),
        Animated.timing(deckY,{toValue:0,duration:verticalDeck,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      ]),
      Animated.timing(collapse,{toValue:1,duration:gridCollapse,easing:Easing.inOut(Easing.cubic),useNativeDriver:true}),
      Animated.parallel([
        Animated.timing(revealOpacity,{toValue:1,duration:brandReveal,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
        Animated.timing(revealY,{toValue:0,duration:brandReveal,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
        Animated.spring(ctaScale,{toValue:1,friction:6,tension:80,useNativeDriver:true}),
      ]),
    ]);
    sequence.current=animation;
    timers.current=[setTimeout(()=>{
      sequence.current?.stop();
      morph.setValue(1);
      deckY.setValue(0);
      deckOpacity.setValue(1);
      collapse.setValue(1);
      revealOpacity.setValue(1);
      revealY.setValue(0);
      ctaScale.setValue(1);
    },4500)];
    animation.start(({finished})=>{
      if(finished){
        clearTimers();
        deckY.setValue(0);
        deckOpacity.setValue(1);
        collapse.setValue(1);
        revealOpacity.setValue(1);
        revealY.setValue(0);
        ctaScale.setValue(1);
      }
    });
  },[clearTimers,morph,deckY,deckOpacity,collapse,revealOpacity,revealY,ctaScale]);

  useEventListener(introPlayer,'playToEnd',()=>{
    if(introEnded.current)return;
    introEnded.current=true;
    Animated.timing(introOpacity,{toValue:0,duration:420,easing:Easing.out(Easing.quad),useNativeDriver:true}).start(({finished})=>{
      if(finished)setIntroFinished(true);
    });
  });
  useEventListener(introPlayer,'statusChange',({status})=>{
    if(status==='error'&&!introEnded.current){
      introEnded.current=true;
      setIntroFinished(true);
    }
  });
  useEffect(()=>{
    if(!introFinished){introPlayer.play();}
    else{introPlayer.pause();runChoreography();}
    return ()=>{clearTimers();sequence.current?.stop();introPlayer.pause();};
  },[introFinished,introPlayer,runChoreography,clearTimers]);

  useEffect(()=>{if(isAuthenticating)setLocalError(null);},[isAuthenticating]);

  const resolvedTagline=sanitizeOpeningTagline(tagline,DEFAULT_OPENING_TAGLINE);
  const error=sanitizeSafeAuthErrorMessage(authErrorMessage)??localError;
  const busy=Boolean(isAuthenticating||loading);

  const onGmail=useCallback(async()=>{
    if(busy)return;
    setLocalError(null);
    onClearAuthError?.();
    if(typeof onPressGmailSignIn!=='function'){
      setLocalError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
      return;
    }
    setLoading(true);
    try{
      const result=await onPressGmailSignIn();
      if(result&&result.success===false){
        setLocalError(sanitizeSafeAuthErrorMessage(result.errorMessage)??DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
      }
    }catch{
      setLocalError(DEFAULT_SAFE_AUTH_ERROR_MESSAGE);
    }finally{
      setLoading(false);
    }
  },[busy,onClearAuthError,onPressGmailSignIn]);

  const pressIn=useCallback(()=>{
    if(!busy)Animated.spring(ctaScale,{toValue:.97,friction:7,tension:140,useNativeDriver:true}).start();
  },[busy,ctaScale]);
  const pressOut=useCallback(()=>{
    Animated.spring(ctaScale,{toValue:1,friction:7,tension:120,useNativeDriver:true}).start();
  },[ctaScale]);

  const emblemScale=morph.interpolate({inputRange:[0,.5,1],outputRange:[.82,1.15,3.6]});
  const whiteOpacity=morph.interpolate({inputRange:[0,.65,1],outputRange:[1,.35,0]});
  const collapsedScale=collapse.interpolate({inputRange:[0,1],outputRange:[1,.62]});
  const collapsedY=collapse.interpolate({inputRange:[0,1],outputRange:[0,-76]});
  const collapsedOpacity=collapse.interpolate({inputRange:[0,1],outputRange:[1,.38]});
  const cardWidth=(width-48)/3;

  return (
    <View style={s.root} testID="opening-screen">
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent"/>
      <Image source={{uri:C.moments[0]?.imageUrl}} style={StyleSheet.absoluteFillObject} resizeMode="cover"/>
      <LinearGradient
        colors={['rgba(18, 14, 12, 0.55)','rgba(18, 14, 12, 0.82)',C.darkEspressoBg]}
        locations={[0,.5,1]}
        style={StyleSheet.absoluteFillObject}
      />
      <Animated.View pointerEvents="none" style={[s.whiteMorph,{opacity:whiteOpacity}]}>
        <Animated.View style={[s.emblem,{transform:[{scale:emblemScale}]}]}>
          <Text style={s.emblemText}>{C.appName.slice(0,1)}</Text>
        </Animated.View>
      </Animated.View>
      <View style={{height:insets.top+31}}/>
      <Animated.View
        style={[
          s.grid,
          {
            opacity:Animated.multiply(deckOpacity,collapsedOpacity),
            transform:[{translateY:Animated.add(deckY,collapsedY)},{scale:collapsedScale}],
          },
        ]}
      >
        <View style={s.tiles}>
          {C.moments.slice(0,6).map(moment=>(
            <View key={moment.id} style={[s.tile,{width:cardWidth,backgroundColor:C.surfaceCardBg}]}>
              <Image source={{uri:moment.imageUrl}} style={s.tileImage} resizeMode="cover"/>
              <View style={s.tileMeta}>
                <Text style={[s.tag,{color:moment.accentHex}]}>{moment.tag}</Text>
                <Text style={s.caption} numberOfLines={1}>{moment.caption}</Text>
              </View>
            </View>
          ))}
        </View>
      </Animated.View>
      <Animated.View
        style={[
          s.reveal,
          {
            paddingBottom:Math.max(insets.bottom+24,34),
            opacity:revealOpacity,
            transform:[{translateY:revealY}],
          },
        ]}
      >
        <View style={s.kickerRow}>
          <Ionicons name="sparkles" size={14} color={C.accentGoldHex}/>
          <Text style={s.kicker}>DARK ESPRESSO EDITION</Text>
        </View>
        <Text style={s.title}>{C.appName}</Text>
        <Text style={s.tagline}>{resolvedTagline}</Text>
        {error!==null&&(
          <View testID="opening-auth-error" style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}
        <Animated.View style={{width:'100%',transform:[{scale:ctaScale}]}}>
          <Pressable
            testID="gmail-signin-button"
            accessibilityRole="button"
            accessibilityLabel={C.ctaLabel}
            accessibilityState={{disabled:busy,busy}}
            disabled={busy}
            onPress={onGmail}
            onPressIn={pressIn}
            onPressOut={pressOut}
            style={({pressed})=>[s.gmail,pressed&&!busy&&s.gmailPressed,busy&&s.disabled]}
          >
            {busy
              ? <ActivityIndicator size="small" color="#120E0C"/>
              : <GmailEnvelopeIcon size={22} testID="gmail-signin-icon"/>}
            <Text style={s.gmailText}>{busy?'Connecting…':C.ctaLabel}</Text>
            {!busy&&<Ionicons name="arrow-forward" size={16} color="#120E0C"/>}
          </Pressable>
        </Animated.View>
      </Animated.View>
      {!introFinished&&(
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{zIndex:30,opacity:introOpacity}]}>
          <VideoView player={introPlayer} style={StyleSheet.absoluteFillObject} contentFit="cover" nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false}/>
        </Animated.View>
      )}
    </View>
  );
};

const s=StyleSheet.create({
  root:{flex:1,overflow:'hidden',backgroundColor:'#120E0C'},
  whiteMorph:{...StyleSheet.absoluteFillObject,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center',zIndex:8},
  emblem:{width:84,height:84,borderRadius:42,backgroundColor:'#120E0C',alignItems:'center',justifyContent:'center'},
  emblemText:{color:'#F5EFEA',fontSize:36,fontWeight:'800'},
  grid:{marginTop:22,paddingHorizontal:16,zIndex:4},
  tiles:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:8},
  tile:{borderRadius:14,overflow:'hidden',borderWidth:1,borderColor:'rgba(255,255,255,0.1)'},
  tileImage:{width:'100%',height:76},
  tileMeta:{padding:6},
  tag:{fontSize:8,fontWeight:'800',letterSpacing:.8},
  caption:{color:'#F5EFEA',fontSize:9.5,fontWeight:'600',marginTop:2},
  reveal:{marginTop:'auto',paddingHorizontal:22,alignItems:'center',zIndex:6,width:'100%'},
  kickerRow:{flexDirection:'row',alignItems:'center',gap:5,marginBottom:6},
  kicker:{color:'#FBBF24',fontSize:10,fontWeight:'700',letterSpacing:1.5},
  title:{color:'#FFFFFF',fontSize:44,fontWeight:'800',letterSpacing:1.2},
  tagline:{color:'#E6DDD6',fontSize:15,fontWeight:'500',letterSpacing:.4,marginTop:4,marginBottom:22,textAlign:'center'},
  gmail:{width:'100%',minHeight:54,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,backgroundColor:'#F5EFEA',paddingVertical:15,borderRadius:999},
  gmailPressed:{opacity:.86},
  disabled:{opacity:.75},
  gmailText:{color:'#120E0C',fontSize:15,fontWeight:'700',textAlign:'center'},
  error:{width:'100%',paddingHorizontal:14,paddingVertical:10,borderRadius:12,marginBottom:12,backgroundColor:'rgba(127,29,29,0.42)',borderWidth:1,borderColor:'rgba(248,113,113,0.45)'},
  errorText:{color:'#FECACA',fontSize:13,lineHeight:18,textAlign:'center',fontWeight:'500'},
});
