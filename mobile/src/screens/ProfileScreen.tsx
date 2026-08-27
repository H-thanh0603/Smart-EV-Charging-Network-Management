import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
} from "react-native";
import { useAuthStore } from "../hooks/useStore";

export default function ProfileScreen({ navigation }: any) {
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    Alert.alert("Đăng xuất", "Bạn muốn đăng xuất?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Đăng xuất",
        style: "destructive",
        onPress: async () => {
          await logout();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container}>
      {/* Profile Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() || "U"}</Text>
        </View>
        <Text style={styles.name}>{user?.name || "Người dùng"}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.tierBadge}>
          <Text style={styles.tierText}>⭐ {user?.loyaltyTier || "BRONZE"}</Text>
        </View>
      </View>

      {/* Menu Items */}
      <View style={styles.menu}>
        <MenuItem icon="👤" label="Chỉnh sửa hồ sơ" />
        <MenuItem icon="💳" label="Phương thức thanh toán" />
        <MenuItem icon="🚗" label="Xe của tôi" />
        <MenuItem icon="⭐" label="Điểm thưởng" badge={`${user?.loyaltyPoints || 0} điểm`} />
        <MenuItem icon="🎁" label="Voucher" />
        <MenuItem icon="🔔" label="Thông báo" />
        <MenuItem icon="❓" label="Trợ giúp" />
        <MenuItem icon="📋" label="Điều khoản sử dụng" />
      </View>

      {/* Logout */}
      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
        <Text style={styles.logoutText}>Đăng xuất</Text>
      </TouchableOpacity>

      {/* Version */}
      <Text style={styles.version}>V-GREEN v1.0.0</Text>
    </ScrollView>
  );
}

function MenuItem({ icon, label, badge }: { icon: string; label: string; badge?: string }) {
  return (
    <TouchableOpacity style={styles.menuItem}>
      <View style={styles.menuLeft}>
        <Text style={styles.menuIcon}>{icon}</Text>
        <Text style={styles.menuLabel}>{label}</Text>
      </View>
      <View style={styles.menuRight}>
        {badge && <Text style={styles.menuBadge}>{badge}</Text>}
        <Text style={styles.menuArrow}>→</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  header: {
    alignItems: "center",
    padding: 24,
    paddingTop: 60,
    backgroundColor: "#fff",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#fff", fontSize: 32, fontWeight: "bold" },
  name: { fontSize: 22, fontWeight: "bold", marginTop: 12 },
  email: { color: "#6b7280", fontSize: 14, marginTop: 4 },
  tierBadge: {
    marginTop: 8,
    backgroundColor: "#fef3c7",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  tierText: { color: "#92400e", fontWeight: "bold", fontSize: 13 },
  menu: { padding: 16 },
  menuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  menuLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuIcon: { fontSize: 20 },
  menuLabel: { fontSize: 15, fontWeight: "500" },
  menuRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  menuBadge: { color: "#10b981", fontSize: 13, fontWeight: "bold" },
  menuArrow: { color: "#9ca3af", fontSize: 16 },
  logoutButton: {
    margin: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "#fef2f2",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  logoutText: { color: "#ef4444", fontWeight: "bold", fontSize: 16 },
  version: { textAlign: "center", color: "#9ca3af", fontSize: 12, padding: 16 },
});
