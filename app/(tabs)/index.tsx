import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Button, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import { Audio } from 'expo-av'; // <--- Import Library Audio

export default function MusicScanner() {
  const [songs, setSongs] = useState<MediaLibrary.Asset[]>([]);
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();
  
  // STATE UNTUK AUDIO
  const [sound, setSound] = useState<Audio.Sound | null>(null); // Menyimpan objek suara
  const [isPlaying, setIsPlaying] = useState(false); // Status lagi muter atau tidak
  const [currentSong, setCurrentSong] = useState<MediaLibrary.Asset | null>(null); // Lagu apa yang lagi diputar

  useEffect(() => {
    if (permissionResponse?.granted) {
      getSongs();
    }
    // Cleanup: Matikan musik jika keluar aplikasi/layar
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [permissionResponse]);

  // --- LOGIKA PEMUTAR MUSIK ---

  async function playSound(uri: any, songData: React.SetStateAction<MediaLibrary.Asset | null>) {
    try {
      // 1. Kalau ada lagu lain yang lagi main, stop dulu
      if (sound) {
        await sound.unloadAsync();
      }

      // 2. Load lagu baru
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: uri },
        { shouldPlay: true } // Langsung mainkan setelah load
      );

      setSound(newSound);
      setCurrentSong(songData);
      setIsPlaying(true);

      // 3. Deteksi kalau lagu selesai
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlaying(false);
        }
      });

    } catch (error) {
      console.log("Gagal memutar:", error);
      Alert.alert("Error", "File audio tidak bisa diputar (format mungkin tidak didukung).");
    }
  }

  async function handlePlayPause() {
    if (!sound) return;

    if (isPlaying) {
      await sound.pauseAsync();
      setIsPlaying(false);
    } else {
      await sound.playAsync();
      setIsPlaying(true);
    }
  }

  // --- LOGIKA SCANNING (Sama seperti sebelumnya) ---
  const askPermission = async () => {
    const result = await requestPermission();
    if (result.granted) getSongs();
  };

  const getSongs = async () => {
    const media = await MediaLibrary.getAssetsAsync({
      mediaType: 'audio',
      first: 50, // Ambil 50 lagu dulu biar ringan
    });
    setSongs(media.assets);
  };

  // --- TAMPILAN ---
  if (!permissionResponse?.granted) {
    return (
      <View style={styles.center}>
        <Text style={{marginBottom: 20}}>Butuh izin untuk memutar musik</Text>
        <Button title="Izinkan Akses" onPress={askPermission} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Daftar Lagu ({songs.length})</Text>
      
      <FlatList
        data={songs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 100 }} // Biar list paling bawah gak ketutup player
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={[
              styles.item, 
              // Ubah warna background kalau lagu ini sedang dipilih
              currentSong?.id === item.id && styles.activeItem 
            ]} 
            onPress={() => playSound(item.uri, item)}
          >
            <Text 
              numberOfLines={1} 
              style={[
                styles.songTitle,
                currentSong?.id === item.id && { color: 'white', fontWeight: 'bold' }
              ]}
            >
              {item.filename}
            </Text>
            <Text style={{ fontSize: 12, color: currentSong?.id === item.id ? '#eee' : '#888' }}>
              {(item.duration / 60).toFixed(2)} Menit
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* --- MINI PLAYER (Muncul di Bawah) --- */}
      {currentSong && (
        <View style={styles.playerBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.playerTitle} numberOfLines={1}>
              {currentSong.filename}
            </Text>
            <Text style={styles.playerStatus}>
              {isPlaying ? "Sedang Memutar..." : "Jeda"}
            </Text>
          </View>
          
          <TouchableOpacity onPress={handlePlayPause} style={styles.playButton}>
            <Text style={styles.playButtonText}>
              {isPlaying ? "||" : "▶"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 50, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  item: { padding: 15, borderBottomWidth: 1, borderColor: '#eee' },
  activeItem: { backgroundColor: '#ff3e3e' }, // Warna merah saat lagu dipilih
  songTitle: { fontSize: 16, color: '#333' },
  
  // Style Mini Player Bawah
  playerBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    backgroundColor: '#222',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 5
  },
  playerTitle: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  playerStatus: { color: '#aaa', fontSize: 12 },
  playButton: {
    backgroundColor: 'white',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 15
  },
  playButtonText: { fontSize: 20, color: 'black', fontWeight: 'bold' }
});