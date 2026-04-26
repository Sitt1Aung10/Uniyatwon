import {
  Stack,
  useRootNavigationState,
  useRouter,
  useSegments,
} from "expo-router";
import { Audio } from "expo-av";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthProvider, useAuth } from "../context/AuthContext";

function StackLayout() {
  const { userSession, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isLoading || !isMounted || !navigationState?.key) return;

    const inAuthGroup = segments[0] === "auth";

    // ✅ ADD THIS LINE — allow postDetail route
    const inPostDetail = segments[0] === "postDetail";

    if (!userSession && !inAuthGroup && !inPostDetail) {
      router.replace("/auth/signup");
    }
    // ✅ Prevent redirect loop when opening post detail
    else if (userSession && inAuthGroup) {
      router.replace("/(tabs)/feed");
    }
  }, [userSession, segments, isLoading, isMounted, navigationState, router]);

  if (isLoading || !isMounted || !navigationState?.key) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#FFD84D" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

      <Stack.Screen
        name="profile_other"
        options={{
          headerShown: true,
          title: "User Profile",
          headerTintColor: "#000",
          headerStyle: { backgroundColor: "#FFD84D" },
        }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
      staysActiveInBackground: false,
    }).catch((error) => {
      console.warn("Audio mode setup failed:", error);
    });
  }, []);

  return (
    <AuthProvider>
      <StackLayout />
    </AuthProvider>
  );
}
