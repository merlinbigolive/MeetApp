import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ActivityIndicator, Animated, Easing, Image, Pressable, StatusBar, StyleSheet, Text, View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {useEventListener} from 'expo';
import {useVideoPlayer, VideoView} from 'expo-video';
import {GmailEnvelopeIcon} from './GmailEnvelopeIcon';
import {DEFAULT_SAFE_AUTH_ERROR_MESSAGE, sanitizeSafeAuthErrorMessage} from '../../types/opening';
import type {OpeningScreenProps} from '../../types/opening';
import {DEMO_MEEI_CHOREOGRAPHY as C} from '../../data/demoMotionChoreography';

export const OpeningScreen: React.FC<OpeningScreenProps> = ({
  isAuthenticating=false,
  authErrorMessage=null,
  onPressGmailSignIn,
  onClearAuthError,
}) => {
  const [loading,setLoading]=useState(false);
  const [introFinished,setIntroFinished]=useState(false);
  const introOpacity=useRef(new Animated.Value(1)).current;
  const introEnded=useRef(false);
  const introPlayer=useVideoPlayer(require('../../../assets/meei-opening-intro.mp4'),player=>{
    player.loop=false;
    player.muted=false;
  });
  const [localError,setLocalError]=useState<string|null>(null);

  const brandOpacity=useRef(new Animated.Value(0)).current;
  const brandY=useRef(new Animated.Value(16)).current;
  const brandScale=useRef(new Animated.Value(.97)).current;
  const taglineOpacity=useRef(new Animated.Value(0)).current;
  const taglineY=useRef(new Animated.Value(16)).current;
  const taglineScale=useRef(new Animated.Value(.97)).current;
  const gmailOpacity=useRef(new Animated.Value(0)).current;
  const gmailY=useRef(new Animated.Value(16)).current;
  const gmailScale=useRef(new Animated.Value(.97)).current;
  const sequence=useRef<Animated.CompositeAnimation|null>(null);

  const runTextReveal=useCallback(()=>{
    sequence.current?.stop();
    brandOpacity.setValue(0);
    brandY.setValue(16);
    brandScale.setValue(.97);
    taglineOpacity.setValue(0);
    taglineY.setValue(16);
    taglineScale.setValue(.97);
    gmailOpacity.setValue(0);
    gmailY.setValue(16);
    gmailScale.setValue(.97);

    const reveal=(opacity:Animated.Value,translateY:Animated.Value,scale:Animated.Value)=>Animated.parallel([
      Animated.timing(opacity,{toValue:1,duration:650,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      Animated.timing(translateY,{toValue:0,duration:700,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
      Animated.timing(scale,{toValue:1,duration:700,easing:Easing.out(Easing.cubic),useNativeDriver:true}),
    ]);

    sequence.current=Animated.sequence([
      Animated.delay(120),
      reveal(brandOpacity,brandY,brandScale),
      Animated.delay(260),
      reveal(taglineOpacity,taglineY,taglineScale),
      Animated.delay(260),
      reveal(gmailOpacity,gmailY,gmailScale),
    ]);
    sequence.current.start();
  },[brandOpacity,brandY,brandScale,taglineOpacity,taglineY,taglineScale,gmailOpacity,gmailY,gmailScale]);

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
    if(!introFinished){
      introPlayer.play();
    }else{
      introPlayer.pause();
      runTextReveal();
    }
    return ()=>{
      sequence.current?.stop();
      introPlayer.pause();
    };
  },[introFinished,introPlayer,runTextReveal]);

  useEffect(()=>{if(isAuthenticating)setLocalError(null);},[isAuthenticating]);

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
    if(!busy)Animated.spring(gmailScale,{toValue:.97,friction:7,tension:140,useNativeDriver:true}).start();
  },[busy,gmailScale]);
  const pressOut=useCallback(()=>{
    Animated.spring(gmailScale,{toValue:1,friction:7,tension:120,useNativeDriver:true}).start();
  },[gmailScale]);

  return (
    <View style={s.root} testID="opening-screen">
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent"/>
      <Image source={{uri:C.moments[0]?.imageUrl}} style={StyleSheet.absoluteFillObject} resizeMode="cover"/>
      <LinearGradient
        colors={['rgba(18, 14, 12, 0.55)','rgba(18, 14, 12, 0.82)',C.darkEspressoBg]}
        locations={[0,.5,1]}
        style={StyleSheet.absoluteFillObject}
      />

      <View style={s.reveal} pointerEvents={introFinished?'auto':'none'}>
        <View style={s.revealGroup}>
          <Animated.View style={{opacity:brandOpacity,transform:[{translateY:brandY},{scale:brandScale}]}}>
            <Text style={s.title}>MEE<Text style={s.titleAccent}>i</Text></Text>
          </Animated.View>

          <Animated.View style={{opacity:taglineOpacity,transform:[{translateY:taglineY},{scale:taglineScale}]}}>
            <Text style={s.tagline}>Social Live Gossip Fun</Text>
          </Animated.View>

          {error!==null&&(
            <View testID="opening-auth-error" style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
              <Text style={s.errorText}>{error}</Text>
            </View>
          )}

          <Animated.View style={{width:'100%',opacity:gmailOpacity,transform:[{translateY:gmailY},{scale:gmailScale}]}}>
            <Pressable
              testID="gmail-signin-button"
              accessibilityRole="button"
              accessibilityLabel="Continue With Gmail"
              accessibilityState={{disabled:busy,busy}}
              disabled={busy||!introFinished}
              onPress={onGmail}
              onPressIn={pressIn}
              onPressOut={pressOut}
              style={({pressed})=>[s.gmail,pressed&&!busy&&s.gmailPressed,busy&&s.disabled]}
            >
              {busy
                ? <ActivityIndicator size="small" color="#18181B"/>
                : <GmailEnvelopeIcon size={20} testID="gmail-signin-icon"/>}
              <Text style={s.gmailText}>{busy?'Connecting…':'Continue With Gmail'}</Text>
            </Pressable>
          </Animated.View>
        </View>
      </View>

      {!introFinished&&(
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{zIndex:30,opacity:introOpacity}]}>
          <VideoView player={introPlayer} style={StyleSheet.absoluteFillObject} contentFit="cover" nativeControls={false} allowsFullscreen={false} allowsPictureInPicture={false}/>
        </Animated.View>
      )}
    </View>
  );
};

const s=StyleSheet.create({
  root:{flex:1,overflow:'hidden',backgroundColor:'#070709'},
  reveal:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',paddingHorizontal:24,zIndex:6},
  revealGroup:{width:'100%',maxWidth:280,alignItems:'center',justifyContent:'center'},
  title:{color:'#FFFFFF',fontSize:46,fontWeight:'900',letterSpacing:-1.2,lineHeight:54,textAlign:'center'},
  titleAccent:{color:'#F43F5E'},
  tagline:{color:'#D4D4D8',fontSize:13,fontWeight:'500',letterSpacing:.6,marginTop:8,marginBottom:28,textAlign:'center'},
  gmail:{width:'100%',minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12,backgroundColor:'#FFFFFF',paddingVertical:14,paddingHorizontal:16,borderRadius:16},
  gmailPressed:{opacity:.88,transform:[{scale:.98}]},
  disabled:{opacity:.72},
  gmailText:{color:'#18181B',fontSize:14,fontWeight:'700',textAlign:'center'},
  error:{width:'100%',paddingHorizontal:14,paddingVertical:10,borderRadius:12,marginBottom:12,backgroundColor:'rgba(127,29,29,0.42)',borderWidth:1,borderColor:'rgba(248,113,113,0.45)'},
  errorText:{color:'#FECACA',fontSize:13,lineHeight:18,textAlign:'center',fontWeight:'500'},
});
