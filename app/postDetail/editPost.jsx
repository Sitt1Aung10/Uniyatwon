import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../../context/AuthContext";
import endpoints from "../../endpoints/endpoints";

const PRIMARY = "#FFD84D";

const firstParam = (v) => v == null ? null : Array.isArray(v) ? v[0] : v;

const mediaRowId = (m) => {
  const id = m.Id ?? m.id ?? m.ID ?? null;
  if (id != null) {
    const sid = String(id).trim();
    if (/^\d+$/.test(sid)) return Number(sid);
  }
  return null;
};

export default function EditPost() {
  const { userSession } = useAuth();
  const router = useRouter();
  const { post_id } = useLocalSearchParams();
  const targetPostKey = firstParam(post_id);

  const [description, setDescription] = useState("");
  const [media, setMedia] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [postType, setPostType] = useState("normal");

  const getAuthMeta = async () => {
    const token = userSession?.token || await AsyncStorage.getItem("token");
    const username = userSession?.Username || await AsyncStorage.getItem("Username") || "";
    return { token, username };
  };

  const normalizeMediaUrl = (rawUrl) => {
    if (!rawUrl) return null;
    if (String(rawUrl).startsWith("http")) return rawUrl;
    const base = endpoints.baseURL.replace(/\/$/, "");
    return `${base}/${String(rawUrl).replace(/^\//, "")}`;
  };

  useEffect(() => {
    fetchPostDetails();
  }, [targetPostKey]);

  const fetchPostDetails = async () => {
    try {
      if (!targetPostKey) return;
      const { token } = await getAuthMeta();
      const detailUrl = `${endpoints.fetchDetailPost}?post_id=${encodeURIComponent(targetPostKey)}`;
      const res = await fetch(detailUrl, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();

      if (data?.success) {
        const payload = data.post || data.data || {};
        setDescription(payload.Description || "");
        setPostType(payload.type || "normal");

        const remoteMedia = (payload.media || []).map((m) => ({
          uri: normalizeMediaUrl(m.Media_url || m.media_url),
          isRemote: true,
          keepToken: mediaRowId(m),
          rawDbUrl: m.Media_url || m.media_url,
          type: m.Media_type || "image",
        })).filter(m => m.uri);

        setMedia(remoteMedia);
      }
    } catch (err) {
      console.log("[EditPost DEBUG] Fetch Error:", err);
    } finally {
      setFetching(false);
    }
  };

  const pickMedia = async () => {
    if (loading) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      // Using string literals is the safest way to avoid 'undefined' errors
      mediaTypes: ['images', 'videos'],

      allowsMultipleSelection: true,
      quality: 0.7,
    });

    if (!result.canceled) {
      const processed = result.assets.map((asset) => ({
        ...asset,
        isRemote: false,
        // Ensure type is captured for your PHP backend
        type: asset.type === 'video' ? 'video' : 'image',
      }));
      setMedia((prev) => [...prev, ...processed]);
    }
  };

  const handleUpdate = async () => {
    if (loading) return;

    const { token, username } = await getAuthMeta();
    if (!token) return Alert.alert("Error", "Session expired.");

    const formData = new FormData();
    formData.append("post_id", targetPostKey);
    formData.append("Description", description);
    formData.append("type", postType);

    const keepList = [];
    media.filter(m => m.isRemote).forEach(m => {
      if (m.keepToken) keepList.push(m.keepToken);
      if (m.rawDbUrl) keepList.push(m.rawDbUrl);
    });
    formData.append("existing_media", JSON.stringify(keepList));

    media.forEach((file, i) => {
      if (!file.isRemote) {
        let ext = file.uri.split(".").pop().toLowerCase();
        const cleanUri = Platform.OS === "ios" ? file.uri.replace("file://", "") : file.uri;
        formData.append("media[]", {
          uri: cleanUri,
          name: `edit_${Date.now()}_${i}.${ext === 'jpg' ? 'jpeg' : ext}`,
          type: file.type === "video" ? "video/mp4" : `image/${ext}`,
        });
      }
    });

    try {
      setLoading(true);
      const res = await fetch(endpoints.editPost, {
        method: "POST",
        body: formData,
        headers: { Authorization: `Bearer ${token}`, "X-Username": username },
      });
      const responseText = await res.text();
      const data = JSON.parse(responseText);

      if (data.success) {
        Alert.alert("Success", "Post updated!", [{ text: "OK", onPress: () => router.back() }]);
      } else {
        Alert.alert("Failed", data.message);
      }
    } catch (err) {
      Alert.alert("Error", "Network request failed.");
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <View style={styles.center}><ActivityIndicator size="large" color={PRIMARY} /></View>;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined} // <-- Change this line
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} disabled={loading}>
            <Ionicons name="close" size={26} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Post</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView style={styles.scrollContent} scrollEnabled={!loading}>
          <TextInput
            multiline
            value={description}
            onChangeText={setDescription}
            editable={!loading}
            style={styles.input}
            placeholder="Edit your description..."
          />
          <ScrollView horizontal style={styles.previewScroll} scrollEnabled={!loading}>
            {media.map((file, index) => (
              <View key={index} style={styles.previewWrapper}>
                <Image source={{ uri: file.uri }} style={styles.preview} />
                <TouchableOpacity
                  style={styles.removeBtn}
                  onPress={() => setMedia(media.filter((_, i) => i !== index))}
                  disabled={loading}
                >
                  <Ionicons name="close" size={16} color="white" />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </ScrollView>

        <View style={styles.footer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.typeSelector}
            scrollEnabled={!loading}
          >
            {["normal", "lost_found", "market_place"].map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setPostType(t)}
                style={[styles.chip, postType === t && styles.chipActive]}
                disabled={loading}
              >
                <Text style={postType === t ? styles.chipTextActive : styles.chipText}>{t.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={styles.bottomBar}>
            <TouchableOpacity onPress={pickMedia} style={styles.addMore} disabled={loading}>
              <Ionicons name="images" size={24} color="#45BD62" />
              <Text style={styles.addMoreText}>Add More</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleUpdate}
              disabled={loading}
              style={[styles.updateBtn, loading && styles.disabledBtn]}
            >
              <Text style={styles.updateText}>{loading ? "..." : "Update"}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading && (
          <View style={styles.blockingOverlay} pointerEvents="auto">
            <View style={styles.noticeCard}>
              <ActivityIndicator size="large" color="#000" />
              <Text style={styles.noticeTitle}>Updating Post</Text>
              <Text style={styles.noticeText}>
                Please wait while your post is uploading. You cannot use the UI
                until it finishes.
              </Text>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0 // <-- Fixes the top header overlap
  },
  center: {
    flex: 1, justifyContent: "center", alignItems: "center"
  },
  header: {
    flexDirection: "row", justifyContent: "space-between", padding: 15, alignItems: "center", borderBottomWidth: 1, borderColor: "#eee"
  },
  headerTitle: {
    fontSize: 18, fontWeight: "bold"
  },
  scrollContent: {
    flex: 1, padding: 15
  },
  input: {
    fontSize: 16, minHeight: 100, textAlignVertical: "top"
  },
  previewScroll: { marginTop: 20 },
  previewWrapper: { marginRight: 10 },
  preview: {
    width: 100, height: 100, borderRadius: 10
  },
  removeBtn: {
    position: "absolute", top: 5, right: 5, backgroundColor: "rgba(0,0,0,0.5)", borderRadius: 10
  },
  footer: {
    borderTopWidth: 1,
    borderColor: "#eee",
    paddingBottom: Platform.OS === 'ios' ? 20 : 55 // <-- Give Android more padding at the bottom
  },
  typeSelector: { padding: 10, flexDirection: 'row' },
  chip: { 
    paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20, backgroundColor: "#f0f0f0", marginRight: 10
   },
  chipActive: { backgroundColor: PRIMARY },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  addMore: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f0f2f5",
    borderRadius: 12,
    paddingVertical: 10,
  },
  addMoreText: {
    marginLeft: 8,
    fontWeight: "600",
    color: "#333",
  },
  updateBtn: {
    flex: 1,
    alignItems: "center",
    backgroundColor: PRIMARY,
    paddingVertical: 10,
    borderRadius: 12,
  },
  updateText: { fontWeight: "bold" },
  disabledBtn: { opacity: 0.7 },
  blockingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.22)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    zIndex: 100,
  },
  noticeCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: "center",
  },
  noticeTitle: {
    marginTop: 12,
    fontSize: 17,
    fontWeight: "700",
    color: "#000",
  },
  noticeText: {
    marginTop: 8,
    fontSize: 14,
    color: "#444",
    textAlign: "center",
    lineHeight: 20,
  },
});
