import { Feather, FontAwesome } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNotifications } from "../../context/NotificationsContext";
import endpoints from "../../endpoints/endpoints";


const PRIMARY = "#FFD84D";
const NOTI_PREVIEW_MAX = 35;
const NOTI_EXTRA_AFTER_TYPE_MAX = 30;
const DEFAULT_NOTIFICATION_TEXT = "sent you a notification";
const TYPE_PHRASES = [
  "liked your post",
  "commented on your post",
];

/* ===================== HELPERS ===================== */

const getFullUrl = (path) => {
  if (!path) return null;
  const base = endpoints.baseURL.endsWith("/")
    ? endpoints.baseURL.slice(0, -1)
    : endpoints.baseURL;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return encodeURI(`${base}${cleanPath}`);
};

const trimText = (value) => String(value || "").replace(/\s+/g, " ").trim();

const shorten = (text, max) =>
  text.length <= max ? text : `${text.slice(0, max).trimEnd()}...`;

const getItemMessage = (item, fallback = "") =>
  normalizeMessage(item?.message || item?.Message || fallback);

const normalizeMessage = (message) =>
  String(message || "").includes("(post_id:")
    ? "commented on your post"
    : String(message || "");

const stripWrappingQuotes = (value) =>
  String(value || "")
    .trim()
    .replace(/^["']+/, "")
    .replace(/["']+$/, "")
    .trim();

const extractPostPreview = (item, message = "") => {
  const directCandidates = [
    item?.post_preview,
    item?.postPreview,
    item?.post_description,
    item?.postDescription,
    item?.post_title,
    item?.postTitle,
    item?.Description,
    item?.description,
  ];

  const direct = directCandidates.find(
    (value) => typeof value === "string" && value.trim(),
  );
  if (direct) return stripWrappingQuotes(direct);

  const matchedType = TYPE_PHRASES.find((phrase) =>
    String(message || "").toLowerCase().includes(phrase),
  );
  if (!matchedType) return "";

  const lower = String(message || "").toLowerCase();
  const typeEnd = lower.indexOf(matchedType) + matchedType.length;
  const trailingPart = trimText(
    String(message || "").slice(typeEnd).replace(/^[^A-Za-z0-9"'(]+/, ""),
  );

  return stripWrappingQuotes(trailingPart);
};

const toPreviewMessage = (message) => {
  const cleaned = trimText(message);

  if (!cleaned) return DEFAULT_NOTIFICATION_TEXT;

  const lower = cleaned.toLowerCase();
  const matchedType = TYPE_PHRASES.find((phrase) => lower.includes(phrase));

  if (!matchedType) return shorten(cleaned, NOTI_PREVIEW_MAX);

  const typeEnd = lower.indexOf(matchedType) + matchedType.length;
  const typePart = trimText(cleaned.slice(0, typeEnd));
  const trailingPart = trimText(
    cleaned.slice(typeEnd).replace(/^[^A-Za-z0-9]+/, ""),
  );

  if (matchedType === "liked your post" && trailingPart) {
    return `${typePart} "${shorten(stripWrappingQuotes(trailingPart), NOTI_EXTRA_AFTER_TYPE_MAX)}"`;
  }

  return trailingPart
    ? `${typePart}: ${shorten(trailingPart, NOTI_EXTRA_AFTER_TYPE_MAX)}`
    : typePart;
};

const isLikeNotification = (item, messageOverride) =>
  String(messageOverride ?? getItemMessage(item))
    .toLowerCase()
    .includes("liked your post");

const extractActorName = (item, message) => {
  const direct =
    item?.from_username ||
    item?.from_user_name ||
    item?.from_name ||
    item?.Username ||
    item?.username;
  if (direct && String(direct).trim()) return String(direct).trim();

  const match = message.match(/^(.+?)\s+liked your post/i);
  return match?.[1]?.trim() || null;
};

const toTime = (item) => {
  const created = item?.created_at || item?.Created_at;
  const t = Date.parse(created || "");
  return Number.isFinite(t) ? t : 0;
};

const buildLikeSummary = (names, totalCount, postPreview = "") => {
  const uniqueNames = [...new Set((names || []).filter(Boolean))];
  const [first, second] = uniqueNames;
  const quotedPost = postPreview
    ? ` "${shorten(stripWrappingQuotes(postPreview), NOTI_EXTRA_AFTER_TYPE_MAX)}"`
    : "";

  if (totalCount <= 1) {
    return first
      ? `${first} liked your post${quotedPost}`
      : `Someone liked your post${quotedPost}`;
  }
  if (!first) return `${totalCount} people liked your post${quotedPost}`;
  if (totalCount === 2 && second) {
    return `${first} and ${second} liked your post${quotedPost}`;
  }
  if (!second) return `${first} and ${totalCount - 1} others liked your post${quotedPost}`;
  return `${first}, ${second} and ${totalCount - 2} others liked your post${quotedPost}`;
};

const aggregateNotifications = (list) => {
  const groupedLikes = new Map();
  const base = [];

  (Array.isArray(list) ? list : []).forEach((item, index) => {
    const message = getItemMessage(item, DEFAULT_NOTIFICATION_TEXT);
    const postId = item?.post_id;
    const isLike = postId && isLikeNotification(item, message);

    if (!isLike) {
      base.push({
        ...item,
        message,
        _groupCount: 1,
        _groupActorNames: [],
        _order: index,
      });
      return;
    }

    const key = `like:${postId}`;
    const actorName = extractActorName(item, message);
    const postPreview = extractPostPreview(item, message);
    const existing = groupedLikes.get(key);

    if (!existing) {
      const seed = {
        ...item,
        id: item?.id ?? `group-like-${postId}`,
        _groupKey: key,
        _groupCount: 1,
        _groupActorNames: actorName ? [actorName] : [],
        _groupPostPreview: postPreview,
        message,
        _order: index,
      };
      groupedLikes.set(key, seed);
      base.push(seed);
      return;
    }

    existing._groupCount += 1;
    if (actorName) existing._groupActorNames.push(actorName);
    if (!existing._groupPostPreview && postPreview) {
      existing._groupPostPreview = postPreview;
    }
    existing.is_read =
      Number(item?.is_read) === 0 || Number(existing?.is_read) === 0 ? 0 : 1;

    if (toTime(item) > toTime(existing)) {
      const latest = item?.created_at || item?.Created_at;
      existing.created_at = latest;
      existing.Created_at = latest;
      if (item?.from_profile_photo) {
        existing.from_profile_photo = item.from_profile_photo;
      }
    }
  });

  return base
    .map((item) =>
      item?._groupCount > 1 && item?._groupKey?.startsWith("like:")
        ? {
            ...item,
            message: buildLikeSummary(
              item._groupActorNames || [],
              item._groupCount,
              item._groupPostPreview || "",
            ),
          }
        : item,
    )
    .sort((a, b) => toTime(b) - toTime(a) || (a._order ?? 0) - (b._order ?? 0))
    .map(({ _groupKey, _groupCount, _groupActorNames, _groupPostPreview, _order, ...rest }) => rest);
};

const mergeNotificationSources = (primaryList, secondaryList) => {
  const seen = new Set();
  const combined = [...(primaryList || []), ...(secondaryList || [])];

  return combined.filter((item) => {
    const msg = getItemMessage(item).toLowerCase();
    const postId = item?.post_id || "";
    const created = String(item?.created_at || item?.Created_at || "");
    const key = `${postId}|${msg}|${created.slice(0, 16)}`; // minute-level dedupe window

    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const parseJsonSafe = (text, fallback = []) => {
  const raw = String(text ?? "").trim();
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error("Notifications JSON parse error:", err, "Raw text:", raw.slice(0, 800));
    return fallback;
  }
};

const extractNotificationList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.notifications)) return data.notifications;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.notifications)) return data.data.notifications;
  if (Array.isArray(data?.result?.notifications)) return data.result.notifications;
  return [];
};

const previewResponse = (text) => String(text ?? "").trim().slice(0, 300);

const getTimeAgo = (value) => {
  const date = new Date(value);
  const time = date.getTime();
  if (!Number.isFinite(time)) return "";

  const diffMs = Date.now() - time;
  const diffMins = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
};

const NotificationsScreen = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const { markAsRead } = useNotifications();

  const fetchNotifications = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      console.log("[Noti] Fetch start", {
        endpoint: endpoints.notifications,
        hasToken: !!token,
      });

      const [apiList, firebaseList] = await Promise.all([
        (async () => {
          try {
            const res = await fetch(endpoints.notifications, {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            });
            const text = await res.text();
            console.log("[Noti] API response", {
              status: res.status,
              ok: res.ok,
              preview: previewResponse(text),
            });
            const data = parseJsonSafe(text, []);
            const list = extractNotificationList(data);
            console.log("[Noti] Parsed notifications", {
              count: list.length,
              shape: Array.isArray(data) ? "array" : typeof data,
            });
            return list;
          } catch (err) {
            console.log("[Noti] API fetch failed", err);
            return [];
          }
        })(),
        Promise.resolve([]),
      ]);

      console.log("[Noti] Firebase notifications", {
        count: firebaseList.length,
      });
      const merged = mergeNotificationSources(apiList, firebaseList);
      console.log("[Noti] Merge summary", {
        apiCount: apiList.length,
        firebaseCount: firebaseList.length,
        mergedCount: merged.length,
      });
      setNotifications(aggregateNotifications(merged));
    } catch (err) {
      console.error("Fetch notifications error:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useFocusEffect(
    useCallback(() => {
      markAsRead();
      fetchNotifications();
    }, [markAsRead, fetchNotifications]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleNotificationPress = (item) => {
    // alert("Notification pressed: " + item.post_id);
    // 1. Navigate to details if post_id exists
    if (item.post_id) {
      // Use query param because the post detail screen expects `post_id` from search params
      router.push(`/postDetail/cachingPost?post_id=${encodeURIComponent(
        item.post_id,
      )}`);
    }

    // 2. Logic to mark as read locally (Optional)
    // setNotifications((prev) =>
    //   prev.map((n) => (n.id === item.id ? { ...n, is_read: 1 } : n)),
    // );
  };

  const renderItem = ({ item }) => {
    const avatarUrl = getFullUrl(item.from_profile_photo);
    const previewMessage = toPreviewMessage(
      item.message || item.Message || "sent you a notification",
    );

    return (
      <TouchableOpacity
        style={[
          styles.notificationCard,
          Number(item.is_read) === 0 && styles.unreadBackground,
        ]}
        activeOpacity={0.7}
        onPress={() => handleNotificationPress(item)}
      >
        {/* Avatar Section */}
        <View style={styles.avatarContainer}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.placeholderAvatar]}>
              <FontAwesome name="user" size={24} color="#aaa" />
            </View>
          )}
          {/* Unread indicator dot */}
          {Number(item.is_read) === 0 && <View style={styles.unreadDot} />}
        </View>

        {/* Text Content */}
        <View style={styles.contentContainer}>
          <Text style={styles.messageText} numberOfLines={3}>
            {previewMessage}
          </Text>
          <Text style={styles.timeText}>
            {getTimeAgo(item.created_at || item.Created_at)}
          </Text>
        </View>

        {/* Chevron for post navigation */}
        {item.post_id && (
          <Feather name="chevron-right" size={18} color="#ddd" />
        )}
      </TouchableOpacity>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={PRIMARY} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Notifications</Text>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item, index) => item.id?.toString() || index.toString()}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={PRIMARY}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Feather name="bell-off" size={60} color="#f0f0f0" />
            <Text style={styles.emptyText}>
              Your notifications will appear here
            </Text>
          </View>
        }
      />
    </View>
  );
};

/* ===================== STYLES ===================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    paddingTop: 60,
    paddingBottom: 15,
    paddingHorizontal: 20,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f5f5f5",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#000",
    letterSpacing: -0.5,
  },
  listContent: {
    paddingBottom: 40,
    flexGrow: 1,
  },
  notificationCard: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 16,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#fafafa",
  },
  unreadBackground: {
    backgroundColor: "#fffdf5", // Very subtle yellow tint for unread
  },
  avatarContainer: {
    position: "relative",
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#f0f0f0",
  },
  placeholderAvatar: {
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#eee",
  },
  unreadDot: {
    position: "absolute",
    right: 0,
    top: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: PRIMARY,
    borderWidth: 2,
    borderColor: "#fff",
  },
  contentContainer: {
    flex: 1,
    marginLeft: 15,
    marginRight: 8,
  },
  usernameText: {
    fontWeight: "700",
    color: "#1a1a1a",
    fontSize: 15,
  },
  messageText: {
    fontSize: 15,
    color: "#444",
    lineHeight: 20,
  },
  timeText: {
    fontSize: 13,
    color: "#999",
    marginTop: 4,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 150,
  },
  emptyText: {
    marginTop: 15,
    color: "#bbb",
    fontSize: 16,
    fontWeight: "500",
  },
});

export default NotificationsScreen;

