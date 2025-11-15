import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';

// Utils: Fungsi untuk mengubah milliseconds ke format MM:SS
const getFormattedTime = (millis: number): string => {
  const totalSeconds = Math.floor(millis / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  
  const padToTwo = (number: number) => (number < 10 ? `0${number}` : number);
  
  return `${padToTwo(minutes)}:${padToTwo(seconds)}`;
};

export default function MusicPlayer() {
  const [songs, setSongs] = useState<MediaLibrary.Asset[]>([]);
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();
  
  // STATE AUDIO
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSong, setCurrentSong] = useState<MediaLibrary.Asset | null>(null);
  
  // STATE SLIDER
  const [positionMillis, setPositionMillis] = useState(0);
  const [durationMillis, setDurationMillis] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);

  // --- SETUP AUDIO MODE DAN GET SONGS ---
  useEffect(() => {
    // 1. Set Audio Mode agar bisa Playback
    const setMode = async () => {
        try {
            await Audio.setAudioModeAsync({
                allowsRecordingIOS: false,
                playsInSilentModeIOS: true,
                shouldDuckAndroid: true,
                playThroughEarpieceAndroid: false,
                staysActiveInBackground: true, // Untuk Background Play
            });
        } catch (e) {
            console.log("Error setting audio mode:", e);
        }
    };
    setMode();
    
    // 2. Minta Izin
    if (permissionResponse?.granted) {
      getSongs();
    }
    
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [permissionResponse]);

  // --- LOGIKA UTAMA AUDIO ---

  async function playSound(uri: any, songData: MediaLibrary.Asset) {
    try {
      // 1. Stop & Hapus lagu sebelumnya jika ada
      if (sound) {
        await sound.unloadAsync();
      }
      
      setDurationMillis(songData.duration * 1000); 
      setPositionMillis(0);

      // 2. Load lagu baru
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: uri },
        { shouldPlay: true }
      );

      setSound(newSound);
      setCurrentSong(songData);
      setIsPlaying(true);

      // 3. Listener: Update posisi slider dan Auto-Next
      newSound.setOnPlaybackStatusUpdate(async (status: any) => {
        if (status.isLoaded) {
          if (!isSeeking) {
            setPositionMillis(status.positionMillis);
          }
          // Auto Next Logic
          if (status.didJustFinish) {
            handleNext();
          }
        }
      });

    } catch (error) {
      console.log("Gagal putar:", error);
      Alert.alert("Error", "Format lagu tidak didukung atau file hilang.");
    }
  }

  async function handlePlayPause() {
    // PERBAIKAN: Cek apakah sound sudah dimuat (loaded) sebelum mencoba pause/play
    if (!sound) {
        console.log("Error: Sound object is null.");
        return;
    }

    const status = await sound.getStatusAsync();
    
    if (!status.isLoaded) { // <--- Pengecekan Kritis
        console.log("Error: Sound is not loaded yet.");
        return;
    }
    
    if (isPlaying) {
      await sound.pauseAsync();
      setIsPlaying(false);
    } else {
      await sound.playAsync();
      setIsPlaying(true);
    }
  }

  // --- LOGIKA SEEKING (MAJU/MUNDUR) ---
  const onSliderValueChange = (value: number) => {
    setIsSeeking(true);
    setPositionMillis(value);
  };

  const onSlidingComplete = async (value: number) => {
    if (sound) {
      await sound.setPositionAsync(value); 
      setIsSeeking(false);
      setPositionMillis(value);
      // Lanjutkan bermain jika lagu sedang dimainkan
      if (!isPlaying) {
        // Cek status loaded lagi sebelum play
        const status = await sound.getStatusAsync();
        if (status.isLoaded) {
          await sound.playAsync();
          setIsPlaying(true);
        }
      }
    }
  };


  // --- LOGIKA NEXT & PREVIOUS (Sama) ---
  const handleNext = () => {
    if (!currentSong || songs.length === 0) return;
    const currentIndex = songs.findIndex((s) => s.id === currentSong.id);
    let nextIndex = currentIndex + 1;
    if (nextIndex >= songs.length) { nextIndex = 0; }
    const nextSong = songs[nextIndex];
    playSound(nextSong.uri, nextSong);
  };

  const handlePrev = () => {
    if (!currentSong || songs.length === 0) return;
    const currentIndex = songs.findIndex((s) => s.id === currentSong.id);
    let prevIndex = currentIndex - 1;
    if (prevIndex < 0) { prevIndex = songs.length - 1; }
    const prevSong = songs[prevIndex];
    playSound(prevSong.uri, prevSong);
  };

  // --- LOGIKA SCANNING ---
  const askPermission = async () => {
    const result = await requestPermission();
    if (result.granted) getSongs();
  };

  const getSongs = async () => {
    const media = await MediaLibrary.getAssetsAsync({ mediaType: 'audio', first: 100 });
    setSongs(media.assets);
  };

  // Tampilan Izin... (Sama)
  if (!permissionResponse?.granted) {
    return (
      <View style={styles.center}>
        <Text style={{marginBottom: 10}}>Butuh Izin Akses Musik</Text>
        <TouchableOpacity style={styles.btnSmall} onPress={askPermission}>
          <Text style={{color: 'white'}}>Izinkan</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.header}>GEMA MUSIC</Text>
        <Text style={styles.subHeader}>{songs.length} Lagu Ditemukan</Text>
      </View>

      <FlatList
        data={songs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 160 }} 
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={[styles.item, currentSong?.id === item.id && styles.activeItem]} 
            onPress={() => playSound(item.uri, item)}
          >
            <Ionicons name="musical-note" size={24} color={currentSong?.id === item.id ? "white" : "#555"} />
            <View style={{marginLeft: 15, flex: 1}}>
              <Text numberOfLines={1} style={[styles.songTitle, currentSong?.id === item.id && {color:'white'}]}>
                {item.filename}
              </Text>
              <Text style={{fontSize: 12, color: currentSong?.id === item.id ? '#ddd' : '#888'}}>
                {getFormattedTime(item.duration * 1000)}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* --- PLAYER BAR (BAWAH) --- */}
      {currentSong && (
        <View style={styles.playerBar}>
          
          {/* Slider dan Waktu */}
          <View style={styles.sliderContainer}>
            <Text style={styles.timeText}>{getFormattedTime(positionMillis)}</Text>
            
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={durationMillis}
              value={positionMillis}
              onValueChange={onSliderValueChange}
              onSlidingComplete={onSlidingComplete}
              minimumTrackTintColor="#ff3e3e"
              maximumTrackTintColor="#555"
              thumbTintColor="#ff3e3e"
            />
            
            <Text style={styles.timeText}>
              {durationMillis > 0 ? getFormattedTime(durationMillis) : '00:00'}
            </Text>
          </View>
          
          {/* Judul Lagu dan Kontrol */}
          <Text style={styles.playerTitle} numberOfLines={1}>
            {currentSong.filename}
          </Text>
          
          <View style={styles.controls}>
            <TouchableOpacity onPress={handlePrev}>
              <Ionicons name="play-skip-back" size={35} color="white" />
            </TouchableOpacity>

            <TouchableOpacity onPress={handlePlayPause} style={styles.playBtnCircle}>
              <Ionicons 
                name={isPlaying ? "pause" : "play"} 
                size={30} 
                color="black" 
                style={{marginLeft: isPlaying ? 0 : 3}}
              />
            </TouchableOpacity>

            <TouchableOpacity onPress={handleNext}>
              <Ionicons name="play-skip-forward" size={35} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerContainer: { paddingTop: 50, paddingBottom: 15, backgroundColor: 'white', elevation: 2, alignItems: 'center' },
  header: { fontSize: 22, fontWeight: '900', color: '#333', letterSpacing: 1 },
  subHeader: { fontSize: 12, color: '#888' },
  
  item: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 15, 
    backgroundColor: 'white', 
    marginHorizontal: 10, 
    marginTop: 10, 
    borderRadius: 10,
    elevation: 1 
  },
  activeItem: { backgroundColor: '#ff3e3e' },
  songTitle: { fontSize: 15, fontWeight: '600', color: '#333' },
  
  playerBar: {
    position: 'absolute',
    bottom: 0, 
    left: 0,
    right: 0,
    backgroundColor: '#222',
    padding: 15,
    paddingBottom: 35, 
    alignItems: 'center',
    elevation: 10,
  },
  
  // STYLE SLIDER BAR
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 10,
    marginBottom: 5,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  timeText: {
    color: '#eee',
    fontSize: 12,
    width: 40, 
    textAlign: 'center',
  },

  playerTitle: { color: 'white', fontSize: 14, fontWeight: 'bold', marginBottom: 10, marginTop: 5 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 30 },
  playBtnCircle: {
    width: 55,
    height: 55,
    backgroundColor: 'white',
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  }
});