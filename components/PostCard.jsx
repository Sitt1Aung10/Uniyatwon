import { FontAwesome, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Video } from "expo-av";
import { useRouter } from "expo-router";
import React, { memo, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import endpoints from "../endpoints/endpoints";
import { getTimeAgo } from "../utils/time";
import Comments from "./comments";

const { width, height } = Dimensions.get("window");
const PRIMARY = "#FFD84D";

function PostCard({
  item,
  currentUsername,
  currentUserUuid,
  isVisible,
  onRefresh,
  onDelete,
}) {
  const router = useRouter();

  // State from your original logic
  const initialLikeCount = item.like_count ?? 0;
  const initialIsLiked = !!(item.is_liked === true || item.is_liked === 1);
  const initialIsSaved = !!(item.is_saved === true || item.is_saved === 1);

  const [liked, setLiked] = useState(initialIsLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [saved, setSaved] = useState(initialIsSaved);
  const [commentVisible, setCommentVisible] = useState(false);
  const [commentCount, setCommentCount] = useState(
    item.comment_count ?? (Array.isArray(item.comments) ? item.comments.length : 0),
  );

  const [viewerVisible, setViewerVisible] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [modalMuted, setModalMuted] = useState(true);
  const [isProcessingLike, setIsProcessingLike] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const MAX_LINES = 3; // Number of lines to show before trimming

  // Add this right below your existing useState declarations
  useEffect(() => {
    setLikeCount(parseInt(item.like_count ?? item.Likes ?? 0));
    setLiked(!!(item.is_liked === true || item.is_liked === 1));
    setSaved(!!(item.is_saved === true || item.is_saved === 1));
    setCommentCount(
      parseInt(item.comment_count ?? (Array.isArray(item.comments) ? item.comments.length : 0)) || 0
    );
  }, [item.like_count, item.Likes, item.is_liked, item.is_saved, item.comment_count, item.comments]);

  const [jwt, setJwt] = useState(null);

  useEffect(() => {
    const loadToken = async () => {
      const token = await AsyncStorage.getItem("token");
      setJwt(token);
    };

    loadToken();
  }, []);

  const refreshSinglePost = async () => {
  if (!jwt) return;

  try {
    const res = await fetch(endpoints.fetchSinglePost, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${jwt}`,
      },
      body: JSON.stringify({
        post_id: item.id,
      }),
    });

    const data = await res.json();

    if (data.success && data.post) {
      setCommentCount(
        parseInt(data.post.comment_count || 0)
      );
    }

  } catch (err) {
    console.log("Refresh post error:", err);
  }
};

  // Animated values
  const scaleLike = useRef(new Animated.Value(1)).current;
  const scaleSave = useRef(new Animated.Value(1)).current;

  // Video Refs
  const feedVideoRef = useRef(null);
  const firstVideoRef = useRef(null);
  const flatListRef = useRef();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const media = Array.isArray(item.media) ? item.media : [];
  const canEditPost =
    !!currentUserUuid &&
    String(item.user_uuid || "").trim() === String(currentUserUuid || "").trim();

  // Autoplay Logic
  useEffect(() => {
    if (!feedVideoRef.current || !isMounted.current) return;
    if (media.length === 1 && media[0]?.Media_type === "video") {
      if (isVisible) {
        feedVideoRef.current
          .playAsync()
          .then(() => setIsPlaying(true))
          .catch(() => { });
      } else {
        feedVideoRef.current
          .pauseAsync()
          .then(() => setIsPlaying(false))
          .catch(() => { });
      }
    }
  }, [isVisible, media]);

  // Modal video play/pause based on visibility & mute
  useEffect(() => {
    if (!flatListRef.current && !firstVideoRef.current) return;

    if (viewerVisible && firstVideoRef.current) {
      firstVideoRef.current
        .setStatusAsync({ shouldPlay: true, isMuted: modalMuted })
        .catch(() => { });
    } else if (!viewerVisible && firstVideoRef.current) {
      firstVideoRef.current
        .setStatusAsync({ shouldPlay: false })
        .catch(() => { });
    }
  }, [viewerVisible, modalMuted]);

  const bounce = (v) => {
    Animated.sequence([
      Animated.timing(v, {
        toValue: 1.3,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(v, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
  };

  const handleViewProfile = (user_uuid) => {
    if (!user_uuid) return;
    router.push({ pathname: "profile_other", params: { user_uuid } });
  };

  const handleSavePost = async (postId) => {
    const prevSaved = saved;
    setSaved(!prevSaved);
    bounce(scaleSave);

    try {
      const token = await AsyncStorage.getItem("token");
      const res = await fetch(endpoints.savePost, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ post_id: postId }),
      });

      const data = await res.json();

      if (!data.success) {
        setSaved(prevSaved);
      } else {
        setSaved(data.action === "saved");
      }
    } catch (err) {
      console.error("Save post error:", err);
      setSaved(prevSaved);
    }
  };

  const openPostLikes = () => {
    const postId = item.id ?? item.post_id;
    if (!postId) return;
    router.push({
      pathname: "/post_likes",
      params: { post_id: String(postId) },
    });
  };

  const openCommentView = () => {
    setCommentVisible(true);
  };

  return (
    <View style={styles.post}>
      <View style={styles.postInner}>
        {/* HEADER */}
        <View style={styles.postHeader}>
          <TouchableOpacity onPress={() => handleViewProfile(item.user_uuid)}>
            <Image
              source={{
                uri: `${endpoints.baseURL.replace(/\/$/, "")}/${item.Profile_photo?.trim() || "default.png"}`,
              }}
              style={styles.postAvatar}
            />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <TouchableOpacity onPress={() => handleViewProfile(item.user_uuid)}>
              <Text style={styles.postName}>{item.Username}</Text>
            </TouchableOpacity>
            <Text style={styles.postTime}>{getTimeAgo(item.Created_at)}</Text>
          </View>
          {onDelete && item.user_uuid === currentUserUuid && (
            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  "Delete Post",
                  "Are you sure you want to delete this post?",
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: () => onDelete(item.id),
                    },
                  ],
                );
              }}
              style={{ padding: 5 }}
            >
              <Ionicons name="trash-outline" size={20} color="#FF6B6B" />
            </TouchableOpacity>
          )}
          {canEditPost && (
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/postDetail/editPost",
                  params: {
                    post_id: String(item.id ?? item.post_id ?? ""),
                    post_uuid: String(
                      (item.post_uuid || item.Post_uuid) ||
                      (item.id ?? item.post_id ?? ""),
                    ),
                  },
                })
              }
              style={{ padding: 5 }}
            >
              <Ionicons name="pencil" size={20} color="#000" />
            </TouchableOpacity>
          )}
        </View>

        {/* DESCRIPTION */}
        <View style={styles.postContainer}>
          {(() => {
            const desc = item.Description || "";
            const needsTruncate = desc.length > 150;
            const displayText = isExpanded ? desc : desc.slice(0, 150);
            return (
              <>
                <Text
                  style={styles.postText}
                  numberOfLines={isExpanded ? undefined : MAX_LINES}
                  ellipsizeMode="tail"
                >
                  {displayText}
                </Text>
                {needsTruncate && (
                  <TouchableOpacity onPress={() => setIsExpanded(!isExpanded)}>
                    <Text style={styles.seeMore}>
                      {isExpanded ? "See less" : "See more"}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            );
          })()}
        </View>

        {/* MEDIA */}
        {media.length > 0 && (
          <View style={{ marginTop: 12 }}>
            {media.length === 1 ? (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => {
                  setActiveIndex(0);
                  setViewerVisible(true);
                }}
                style={{ marginTop: 12, borderRadius: 12, overflow: "hidden" }}
              >
                {media[0].Media_type === "video" ? (
                  <View>
                    <Video
                      ref={feedVideoRef}
                      source={{
                        uri: `${endpoints.baseURL.replace(/\/$/, "")}${media[0].Media_url.startsWith("/") ? "" : "/"}${media[0].Media_url}`,
                      }}
                      style={viewerStyles.feedVideo}
                      resizeMode="cover"
                      isMuted
                      shouldPlay={isVisible}
                      isLooping
                    />
                  </View>
                ) : (
                  <Image
                    source={{
                      uri: `${endpoints.baseURL.replace(/\/$/, "")}${media[0].Media_url.startsWith("/") ? "" : "/"}${media[0].Media_url}`,
                    }}
                    style={styles.postImage}
                  />
                )}
              </TouchableOpacity>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {media.map((m, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.carouselItem}
                    onPress={() => {
                      setActiveIndex(i);
                      setViewerVisible(true);
                    }}
                  >
                    <Image
                      source={{
                        uri: `${endpoints.baseURL.replace(/\/$/, "")}${m.Media_url.startsWith("/") ? "" : "/"}${m.Media_url}`,
                      }}
                      style={styles.postImage}
                    />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        )}

        {/* ACTIONS */}
        <View style={styles.postActions}>
          <View style={styles.like_comment}>
            <View style={styles.likeActionGroup}>
              <TouchableOpacity
                disabled={isProcessingLike}
                onPress={async () => {
                  setIsProcessingLike(true);
                  const prev = liked;
                  setLiked(!prev);
                  setLikeCount(prev ? likeCount - 1 : likeCount + 1);
                  bounce(scaleLike);
                  const token = await AsyncStorage.getItem("token");
                  try {
                    const res = await fetch(endpoints.likePost, {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                      },
                      body: JSON.stringify({ post_id: item.id }),
                    });

                    const data = await res.json();

                    if (!data?.success) {
                      setLiked(prev);
                      setLikeCount(prev ? likeCount - 1 : likeCount + 1);
                    } else if (typeof data.like_count !== "undefined") {
                      setLikeCount(parseInt(data.like_count) || 0);
                      setLiked(!!(data.is_liked === true || data.is_liked == 1));
                    }
                  } catch (err) {
                    console.error("Like post error:", err);
                    setLiked(prev);
                  } finally {
                    setIsProcessingLike(false);
                  }
                }}
              >
                <Animated.View
                  style={[
                    styles.actionRow,
                    { transform: [{ scale: scaleLike }] },
                  ]}
                >
                  <FontAwesome
                    name={liked ? "heart" : "heart-o"}
                    size={18}
                    color={liked ? "#D64545" : "#444"}
                  />
                </Animated.View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={openPostLikes}
                style={styles.likesTapArea}
                hitSlop={{ top: 8, bottom: 8, left: 10, right: 16 }}
              >
                <Text style={[styles.likesTapText, liked && { color: "#D64545" }]}>
                  {likeCount}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={12}
                  color={liked ? "#D64545" : "#666"}
                />
              </TouchableOpacity>
            </View>

            <View style={styles.commentActionGroup}>
              <TouchableOpacity onPress={openCommentView}>
                <View style={styles.actionRow}>
                  <FontAwesome name="comment-o" size={18} color="#444" />
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={openCommentView}
                style={styles.commentsTapArea}
                hitSlop={{ top: 8, bottom: 8, left: 10, right: 16 }}
              >
                <Text style={styles.commentsTapText}>{commentCount ?? 0}</Text>
                <Ionicons name="chevron-forward" size={12} color="#666" />
              </TouchableOpacity>
            </View>
          </View>

          {item.user_uuid !== currentUserUuid && (
            <TouchableOpacity onPress={() => handleSavePost(item.id)}>
              <Animated.View style={{ transform: [{ scale: scaleSave }] }}>
                <FontAwesome
                  name={saved ? "bookmark" : "bookmark-o"}
                  size={18}
                  color={saved ? PRIMARY : "#444"}
                />
              </Animated.View>
            </TouchableOpacity>
          )}
        </View>

        {/* COMMENT MODAL */}
        <Modal visible={commentVisible} animationType="slide">
          <View style={styles.commentBox}>
            <View style={styles.commentHeader}>
              <Text style={styles.commentTitle}>Comments</Text>
              <TouchableOpacity onPress={() => setCommentVisible(false)}>
                <Ionicons name="close" size={26} />
              </TouchableOpacity>
            </View>
            <Comments
              post_id={item.id}
              comments={item.comments || []}
              commentComplete={refreshSinglePost}
              like_count={likeCount}
              onCommentsUpdated={(n) => setCommentCount(n)}
              onNavigate={(path, params) => {
                setCommentVisible(false);
                setTimeout(() => {
                  router.push({ pathname: path, params });
                }, 300);
              }}
            />
          </View>
        </Modal>

        {/* MEDIA SWIPE MODAL */}
        <Modal visible={viewerVisible} animationType="fade" transparent={true}>
          <View style={viewerStyles.modalBackground}>
            <FlatList
              ref={flatListRef}
              data={media}
              horizontal
              pagingEnabled
              keyExtractor={(_, index) => String(index)}
              initialScrollIndex={activeIndex}
              getItemLayout={(_, index) => ({
                length: width,
                offset: width * index,
                index,
              })}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(ev) => {
                const index = Math.round(
                  ev.nativeEvent.contentOffset.x / width,
                );
                setActiveIndex(index);
                if (index !== 0) firstVideoRef.current?.pauseAsync();
                else if (media[0]?.Media_type === "video")
                  firstVideoRef.current?.playAsync();
              }}
              renderItem={({ item: m, index }) => {
                const url = `${endpoints.baseURL.replace(/\/$/, "")}${m.Media_url.startsWith("/") ? "" : "/"}${m.Media_url}`;
                const isFirstVideo = index === 0 && m.Media_type === "video";

                return (
                  <View style={viewerStyles.fullScreenContainer}>
                    {m.Media_type === "video" ? (
                      <View
                        style={{
                          width,
                          height,
                          justifyContent: "center",
                          alignItems: "center",
                        }}
                      >
                        <Video
                          ref={isFirstVideo ? firstVideoRef : null}
                          source={{ uri: url }}
                          style={viewerStyles.fullScreenVideo}
                          resizeMode="contain"
                          useNativeControls={false} // Disable the seeker bar and other UI
                          shouldPlay={viewerVisible && index === activeIndex}
                          isMuted={false} // Full screen usually has sound
                        />

                        {/* Custom Play/Pause Overlay */}
                        <TouchableOpacity
                          style={viewerStyles.customControlsOverlay}
                          onPress={async () => {
                            const videoRef = isFirstVideo
                              ? firstVideoRef.current
                              : null;
                            if (videoRef) {
                              const status = await videoRef.getStatusAsync();
                              if (status.isPlaying) {
                                await videoRef.pauseAsync();
                                setIsPlaying(false);
                              } else {
                                await videoRef.playAsync();
                                setIsPlaying(true);
                              }
                            }
                          }}
                        >
                          {/* The icon only shows when paused to keep the view clean */}
                          {!isPlaying && (
                            <Ionicons
                              name="play"
                              size={60}
                              color="rgba(255,255,255,0.8)"
                            />
                          )}
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Image
                        source={{ uri: url }}
                        style={viewerStyles.fullScreenVideo}
                        resizeMode="contain"
                      />
                    )}
                  </View>
                );
              }}
            />

            <TouchableOpacity
              style={viewerStyles.closeButton}
              onPress={() => {
                firstVideoRef.current?.pauseAsync();
                setViewerVisible(false);
              }}
            >
              <Text style={{ color: "#fff", fontSize: 16 }}>Close</Text>
            </TouchableOpacity>
          </View>
        </Modal>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  post: { paddingHorizontal: 16, marginBottom: 24 },
  postHeader: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  postAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 10 },
  postName: { fontWeight: "600" },
  postTime: { fontSize: 11, color: "#888" },
  postText: { marginTop: 10 },
  seeMore: { color: "#007AFF", fontWeight: "600", marginTop: 4, fontSize: 14 },
  postImage: {
    height: 200,
    width: "100%",
    borderRadius: 12,
    backgroundColor: "#f0f0f0",
  },
  carouselItem: {
    width: width * 0.65,
    marginRight: 10,
    borderRadius: 12,
    overflow: "hidden",
  },
  postActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  postInner: { position: "relative" },
  deleteButton: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 20,
  },
  like_comment: { flexDirection: "row", alignItems: "center", gap: 30 },
  likeActionGroup: { flexDirection: "row", alignItems: "center" },
  commentActionGroup: { flexDirection: "row", alignItems: "center" },
  likesTapArea: {
    marginLeft: 6,
    minWidth: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#ececec",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  likesTapText: { fontSize: 14, fontWeight: "600", marginRight: 4 },
  commentsTapArea: {
    marginLeft: 6,
    minWidth: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
    borderWidth: 1,
    borderColor: "#ececec",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  commentsTapText: { fontSize: 14, fontWeight: "600", marginRight: 4 },
  actionRow: { flexDirection: "row", alignItems: "center" },
  actionText: { marginLeft: 6, fontSize: 14 },
  commentBox: { flex: 1, backgroundColor: "#fff", paddingTop: 50 },
  commentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderBottomWidth: 0.5,
    borderBottomColor: "#eee",
  },
  commentTitle: { fontSize: 18, fontWeight: "700" },
});

const viewerStyles = StyleSheet.create({
  modalBackground: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButton: {
    position: "absolute",
    top: 50,
    right: 20,
    padding: 10,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderRadius: 20,
  },
  feedVideo: {
    width: "100%",
    height: 250,
    borderRadius: 12,
    backgroundColor: "#000",
  },
  feedVideoOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  fullScreenContainer: {
    width,
    height,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000",
  },
  fullScreenVideo: { width, height, backgroundColor: "#000" },
  postText: { fontSize: 14, color: "#333", lineHeight: 20 },
  seeMore: { color: "#007AFF", fontWeight: "600", marginTop: 4 },
  postContainer: { paddingHorizontal: 16, marginVertical: 8 },
  customControlsOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "transparent", // invisible so it doesn't block the video
  },
});

const areEqual = (prevProps, nextProps) => {
  const prevItem = prevProps.item || {};
  const nextItem = nextProps.item || {};

  return (
    prevItem.id === nextItem.id &&
    prevItem.Description === nextItem.Description &&
    prevItem.Profile_photo === nextItem.Profile_photo &&
    prevItem.Created_at === nextItem.Created_at &&
    prevItem.like_count === nextItem.like_count &&
    prevItem.is_liked === nextItem.is_liked &&
    prevItem.is_saved === nextItem.is_saved &&
    (prevItem.media?.length || 0) === (nextItem.media?.length || 0) &&
    (prevItem.comments?.length || 0) === (nextItem.comments?.length || 0) &&
    prevProps.currentUsername === nextProps.currentUsername &&
    prevProps.currentUserUuid === nextProps.currentUserUuid &&
    prevProps.isVisible === nextProps.isVisible &&
    prevProps.onRefresh === nextProps.onRefresh &&
    prevProps.onDelete === nextProps.onDelete
  );
};

export default memo(PostCard, areEqual);
