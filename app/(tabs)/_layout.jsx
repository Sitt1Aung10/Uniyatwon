import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NotificationsProvider, useNotifications } from "../../context/NotificationsContext";

function TabsContent() {
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotifications();

  return (
    <Tabs
      initialRouteName="feed"
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, focused }) => {
          let iconName;
          const size = 20;

          if (route.name === "feed") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "search") {
            iconName = focused ? "search" : "search-outline";
          } else if (route.name === "create") {
            iconName = "add";
            return (
              <View style={styles.createButtonContainer}>
                <View style={styles.createButton}>
                  <Ionicons name={iconName} size={32} color="#000" />
                </View>
              </View>
            );
          } else if (route.name === "noti") {
            iconName = focused
              ? "notifications"
              : "notifications-outline";
          } else if (route.name === "profile") {
            iconName = focused ? "person" : "person-outline";
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },

        tabBarActiveTintColor: "#FFD84D",
        tabBarInactiveTintColor: "#8e8e93",
        headerShown: false,

        tabBarStyle: {
          height : 60 + insets.bottom,          // 🔥 dynamic height
          paddingBottom: 0,        // 🔥 key fix
          paddingTop: 0,
          backgroundColor: "#fff",
          borderTopWidth: 1,
          borderTopColor: "#e5e5e5",
          borderBottomWidth: 1,
          borderBottomColor: "#e5e5e5",
          elevation: 0,
          shadowOpacity: 0,
        },

        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
          marginTop: 2,
        },
      })}
    >
      <Tabs.Screen name="feed" options={{ title: "Home" }} />
      <Tabs.Screen name="search" options={{ title: "Search" }} />

      <Tabs.Screen
        name="create"
        options={{
          title: "",
          tabBarLabel: () => null,
        }}
      />

      <Tabs.Screen name="noti" options={{ title: "Noti", tabBarBadge: unreadCount > 0 ? unreadCount.toString() : undefined }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}

export default function TabsLayout() {
  // useEffect(() => {
  //   if (Platform.OS === "android") {
  //     NavigationBar.setBackgroundColorAsync("white");
  //     NavigationBar.setButtonStyleAsync("dark");
  //   }
  // }, []);

  return (
    <NotificationsProvider>
      <StatusBar style="dark" backgroundColor="white" />
      <TabsContent />
    </NotificationsProvider>
  );
}

const styles = StyleSheet.create({
  createButtonContainer: {
    position: "absolute",
    top: -30, // 🔥 adjusted for new height
    justifyContent: "center",
    alignItems: "center",
    width: 50,
  },

  createButton: {
    width: 50,
    height: 50,
    borderRadius: 31,
    backgroundColor: "#FFD84D",
    justifyContent: "center",
    alignItems: "center",

    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.2,
        shadowRadius: 2,
      },
      android: {
        elevation: 4,
      },
    }),
  },
});