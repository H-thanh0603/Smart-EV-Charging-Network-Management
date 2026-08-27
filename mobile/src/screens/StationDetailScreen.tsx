import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import { api } from "../services/api";

const CONNECTOR_COLORS: Record<string, string> = {
  AVAILABLE: "#10b981",
  OCCUPIED: "#f59e0b",
  CHARGING: "#06b6d4",
  MAINTENANCE: "#ef4444",
  OFFLINE: "#9ca3af",
};

export default function StationDetailScreen({ route, navigation }: any) {
  const { station } = route.params;
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSlots();
  }, []);

  const loadSlots = async () => {
    try {
      const data = await api.getStationSlots(station.id);
      setSlots(data);
    } catch {
      Alert.alert("Lỗi", "Không thể tải danh sách trụ sạc");
    }
    setLoading(false);
  };

  const handleStartCharging = (slot: any) => {
    if (slot.status !== "AVAILABLE") {
      Alert.alert("Thông báo", "Trụ sạc này hiện không khả dụng");
      return;
    }
    // Navigate to charging flow
    Alert.alert(
      "Bắt đầu sạc",
      `Trụ ${slot.slotNumber} — ${slot.connectorType} — ${slot.powerKw}kW\nGiá: ${slot.pricePerKwh?.toLocaleString("vi-VN") || "N/A"} ₫/kWh`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Bắt đầu",
          onPress: () => {
            // TODO: implement charging start flow
            Alert.alert("Đang phát triển", "Tính năng sẽ sớm ra mắt");
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      {/* Station Info */}
      <View style={styles.header}>
        <Text style={styles.name}>{station.name}</Text>
        <Text style={styles.address}>📍 {station.address}, {station.city}</Text>
        <View style={styles.metaRow}>
          <View style={styles.metaBadge}>
            <Text style={styles.metaLabel}>⭐ Đánh giá</Text>
            <Text style={styles.metaValue}>{station.rating || "N/A"}</Text>
          </View>
          <View style={styles.metaBadge}>
            <Text style={styles.metaLabel}>🔌 Trụ sạc</Text>
            <Text style={styles.metaValue}>{slots.length}</Text>
          </View>
          <View style={styles.metaBadge}>
            <Text style={styles.metaLabel}>🟢 Trống</Text>
            <Text style={styles.metaValue}>
              {slots.filter((s) => s.status === "AVAILABLE").length}
            </Text>
          </View>
        </View>
      </View>

      {/* Slots */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Danh sách trụ sạc</Text>
        {loading ? (
          <ActivityIndicator size="large" color="#10b981" style={{ marginTop: 20 }} />
        ) : (
          slots.map((slot) => (
            <TouchableOpacity
              key={slot.id}
              style={[
                styles.slotCard,
                slot.status === "AVAILABLE" && styles.slotAvailable,
              ]}
              onPress={() => handleStartCharging(slot)}
            >
              <View style={styles.slotHeader}>
                <Text style={styles.slotNumber}>Trụ {slot.slotNumber}</Text>
                <View
                  style={[
                    styles.slotStatus,
                    { backgroundColor: CONNECTOR_COLORS[slot.status] || "#9ca3af" },
                  ]}
                >
                  <Text style={styles.slotStatusText}>{slot.status}</Text>
                </View>
              </View>
              <View style={styles.slotDetails}>
                <Text style={styles.slotDetail}>🔌 {slot.connectorType}</Text>
                <Text style={styles.slotDetail}>⚡ {slot.powerKw} kW</Text>
                {slot.pricePerKwh && (
                  <Text style={styles.slotDetail}>
                    💰 {slot.pricePerKwh.toLocaleString("vi-VN")} ₫/kWh
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Map placeholder */}
      <View style={styles.mapPlaceholder}>
        <Text style={styles.mapText}>🗺️ Bản đồ — Coming soon</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  header: { padding: 16, backgroundColor: "#fff" },
  name: { fontSize: 22, fontWeight: "bold" },
  address: { color: "#6b7280", fontSize: 14, marginTop: 4 },
  metaRow: { flexDirection: "row", gap: 12, marginTop: 16 },
  metaBadge: {
    flex: 1,
    backgroundColor: "#f3f4f6",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  metaLabel: { fontSize: 12, color: "#6b7280" },
  metaValue: { fontSize: 18, fontWeight: "bold", marginTop: 4 },
  section: { padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 12 },
  slotCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  slotAvailable: { borderColor: "#10b981", borderWidth: 2 },
  slotHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  slotNumber: { fontSize: 16, fontWeight: "bold" },
  slotStatus: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  slotStatusText: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  slotDetails: { flexDirection: "row", gap: 16, marginTop: 8 },
  slotDetail: { color: "#6b7280", fontSize: 13 },
  mapPlaceholder: {
    margin: 16,
    height: 200,
    backgroundColor: "#e5e7eb",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  mapText: { color: "#9ca3af", fontSize: 16 },
});
