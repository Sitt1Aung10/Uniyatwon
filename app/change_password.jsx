import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import endpoints from "../endpoints/endpoints";

export default function ChangePassword() {
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const sendVerificationEmail = async () => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert("Error", "User not authenticated");
        return;
      }

      setSendingVerification(true);

      const res = await fetch(endpoints.sendEmailVerification, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok || !data?.success) {
        Alert.alert("Failed", data?.message || "Could not send verification email");
        return;
      }

      setVerificationSent(true);
      setEmailVerified(false);
      Alert.alert("Check your inbox", "A verification code was sent to your email.");
    } catch (error) {
      console.error("Send Verification Email Error:", error);
      Alert.alert("Error", "Cannot send verification email right now.");
    } finally {
      setSendingVerification(false);
    }
  };

  const verifyEmail = async () => {
    if (!verificationCode.trim()) {
      Alert.alert("Error", "Please enter the verification code from your email");
      return;
    }

    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert("Error", "User not authenticated");
        return;
      }

      setVerifyingEmail(true);

      const code = verificationCode.trim();
      const res = await fetch(endpoints.verifyEmailForPasswordChange, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          code,
          verification_code: code,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data?.success) {
        Alert.alert("Failed", data?.message || "Email verification failed");
        return;
      }

      setEmailVerified(true);
      Alert.alert("Verified", "Email verification successful. You can now update password.");
    } catch (error) {
      console.error("Verify Email Error:", error);
      Alert.alert("Error", "Cannot verify email right now.");
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Error", "All fields are required");
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert("Error", "New passwords do not match");
      return;
    }

    if (!emailVerified) {
      Alert.alert("Verification Required", "Please verify your email before changing password");
      return;
    }

    try {
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        Alert.alert("Error", "User not authenticated");
        return;
      }

      setSubmitting(true);

      const res = await fetch(endpoints.changePassword, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      const data = await res.json();

      if (!data?.success) {
        Alert.alert("Failed", data?.message || "Password change failed");
        return;
      }

      Alert.alert("Success", "Password changed successfully");
      router.back();
    } catch (error) {
      console.error("Change Password Error:", error);
      Alert.alert("Error", "Cannot connect to server. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Change Password</Text>

        <Text style={styles.label}>Email Verification</Text>
        <Text style={styles.sectionDesc}>
          Verify your email before updating your password.
        </Text>

        <TouchableOpacity
          style={styles.secondaryBtn}
          onPress={sendVerificationEmail}
          disabled={sendingVerification}
        >
          <Text style={styles.secondaryBtnText}>
            {sendingVerification ? "Sending..." : "Send Verification Email"}
          </Text>
        </TouchableOpacity>

        {verificationSent && !emailVerified && (
          <>
            <Text style={styles.label}>Verification Code</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter code from email"
              value={verificationCode}
              onChangeText={setVerificationCode}
              autoCapitalize="none"
            />

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={verifyEmail}
              disabled={verifyingEmail}
            >
              <Text style={styles.secondaryBtnText}>
                {verifyingEmail ? "Verifying..." : "Verify Email"}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {emailVerified && (
          <Text style={styles.verifiedText}>Email verified successfully.</Text>
        )}

        <Text style={styles.label}>Current Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter current password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
        />

        <Text style={styles.label}>New Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter new password"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
        />

        <Text style={styles.label}>Confirm Password</Text>
        <TextInput
          style={styles.input}
          placeholder="Confirm new password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />

        <TouchableOpacity
          style={[
            styles.submitBtn,
            (!emailVerified || submitting) && styles.submitBtnDisabled,
          ]}
          onPress={handleChangePassword}
          disabled={!emailVerified || submitting}
        >
          <Text style={styles.submitText}>{submitting ? "Updating..." : "Update Password"}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.linkButton}
          onPress={() => router.back()}
        >
          <Text style={styles.linkText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f2f2f2",
    justifyContent: "center",
    padding: 20,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    elevation: 5,
  },

  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 15,
    textAlign: "center",
  },

  sectionDesc: {
    fontSize: 13,
    color: "#555",
    marginBottom: 10,
  },

  label: {
    fontSize: 14,
    marginBottom: 5,
    marginTop: 10,
  },

  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    padding: 12,
    marginBottom: 5,
  },

  secondaryBtn: {
    backgroundColor: "#eef4ff",
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#cddfff",
  },

  secondaryBtnText: {
    color: "#0f3d85",
    textAlign: "center",
    fontWeight: "600",
  },

  verifiedText: {
    marginTop: 10,
    color: "#1d8f49",
    fontWeight: "600",
  },

  submitBtn: {
    backgroundColor: "#007bff",
    padding: 14,
    borderRadius: 10,
    marginTop: 20,
  },

  submitBtnDisabled: {
    opacity: 0.55,
  },

  submitText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
  },

  linkButton: {
    marginTop: 15,
  },

  linkText: {
    textAlign: "center",
    color: "#007bff",
  },
});
