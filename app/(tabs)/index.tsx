import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Button, StyleSheet, Alert } from 'react-native';
import * as MediaLibrary from 'expo-media-library';

export default function MusicScanner() {
  const [songs, setSongs] = useState<MediaLibrary.Asset[]>([]);
  
  // 1. GUNAKAN HOOK INI (Wajib untuk Expo Router)
  // Ini cara paling aman memantau status izin
  const [permissionResponse, requestPermission] = MediaLibrary.usePermissions();

  useEffect(() => {
    // Cek otomatis saat aplikasi dibuka
    if (permissionResponse?.granted) {
      getSongs();
    }
  }, [permissionResponse]);

  // Fungsi 1: Meminta Izin
  const askPermission = async () => {
    try {
      const result = await requestPermission();
      if (result.granted) {
        getSongs(); // Kalau diizinkan, langsung ambil lagu
      } else {
        Alert.alert("Izin Ditolak", "Mohon izinkan akses media di pengaturan agar lagu bisa muncul.");
      }
    } catch (error) {
      console.log("Error izin:", error);
    }
  };

  // Fungsi 2: Mengambil Lagu (Hanya jalan jika izin OK)
  const getSongs = async () => {
    try {
      const media = await MediaLibrary.getAssetsAsync({
        mediaType: 'audio', // Fokus Audio
        first: 100,
      });
      setSongs(media.assets);
    } catch (error) {
      console.log("Gagal ambil lagu:", error);
    }
  };

  // --- TAMPILAN ---

  // A. Sedang memuat status izin...
  if (!permissionResponse) {
    return <View style={styles.center}><Text>Memeriksa izin...</Text></View>;
  }

  // B. Jika Izin BELUM Diberikan -> Tampilkan Tombol
  if (!permissionResponse.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>Aplikasi butuh izin akses Musik</Text>
        <Button title="Izinkan Akses" onPress={askPermission} />
      </View>
    );
  }

  // C. Jika Izin SUDAH Diberikan -> Tampilkan Lagu
  return (
    <View style={styles.container}>
      <Text style={styles.header}>Daftar Lagu ({songs.length})</Text>
      <FlatList
        data={songs}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text numberOfLines={1} style={styles.songTitle}>{item.filename}</Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.text}>Tidak ada lagu ditemukan.</Text>}
      />
      <Button title="Scan Ulang" onPress={getSongs} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 50, backgroundColor: '#fff' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  header: { fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  item: { padding: 15, borderBottomWidth: 1, borderColor: '#eee' },
  songTitle: { fontSize: 16 },
  text: { fontSize: 16, color: '#555' }
});