import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from "react-native";
import { useSessionStore } from "../hooks/useStore";
import { api } from "../services/api";

const STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang sạc",
  COMPLETED: "Hoàn thành",
  FAILED: "Thất bại",
  EXPIRED: "Hết hạn",
};

const STATUS_COLOR: Record<string, string> = {
  ACTIVE: "#06b6d4",
  COMPLETED: "#10b981",
  FAILED: "#ef4444",
  EXPIRED: "#9ca3af",
};

export default function SessionsScreen({ navigation }: any) {
  const { sessions, isLoading, fetchSessions } = useSessionStore();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("ALL");

  useEffect(() => {
    fetchSessions(filter === "ALL" ? undefined : filter);
  }, [filter]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSessions(filter === "ALL" ? undefined : filter);
    setRefreshing(false);
  };

  const handleStopSession = async (sessionId: string) => {
    Alert.alert("Dừng sạc", "Bạn muốn dừng phiên sạc này?", [
      { text: "Hủy", style: "cancel" },
      {
        text: "Dừng",
        style: "destructive",
        onPress: async () => {
          try {
            await api.stopSession(sessionId);
            fetchSessions(filter === "ALL" ? undefined : filter);
            Alert.alert("Thành công", "Đã dừng phiên sạc");
          } catch {
            Alert.alert("Lỗi", "Không thể dừng phiên sạc");
          }
        },
      },
    ]);
  };

  const filteredSessions = filter === "ALL"
    ? sessions
    : sessions.filter((s) => s.status === filter);

  return (
    <View style={styles.container}>
      {/* Filter */}
      <View style={styles.filterRow}>
        {["ALL", "ACTIVE", "COMPLETED"].map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f && styles.filterActive]}
            onPress={() => setFilter(f)}
          >
            <Text
              style={[styles.filterText, filter === f && styles.filterTextActive]}
            >
              {f === "ALL" ? "Tất cả" : f === "ACTIVE" ? "Đang sạc" : "Hoàn thành"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Session List */}
      <FlatList
        data={filteredSessions}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.sessionCard,
              item.status === "ACTIVE" && styles.sessionActive,
            ]}
          >
            <View style={styles.sessionHeader}>
              <Text style={styles.sessionStation}>{item.stationName}</Text>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: STATUS_COLOR[item.status] || "#9ca3af" },
                ]}
              >
                <Text style={styles.statusText}>
                  {STATUS_LABEL[item.status] || item.status}
                </Text>
              </View>
            </View>

            <View style={styles.sessionDetails}>
              <Text style={styles.detail}>🔌 {item.slotNumber}</Text>
              <Text style={styles.detail}>
                ⚡ {item.energyKwh?.toFixed(1) || 0} kWh
              </Text>
              <Text style={styles.detail}>⏱️ {item.durationMin} phút</Text>
            </View>

            <View style={styles.sessionFooter}>
              <Text style={styles.sessionTime}>
                {new Date(item.startTime).toLocaleString("vi-VN")}
              </Text>
              <Text style={styles.sessionAmount}>
                {item.amount?.toLocaleString("vi-VN") || 0} ₫
              </Text>
            </View>

            {item.status === "ACTIVE" && (
              <TouchableOpacity
                style={styles.stopButton}
                onPress={() => handleStopSession(item.id)}
              >
                <Text style={styles.stopButtonText}>Dừng sạc</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {isLoading ? "Đang tải..." : "Không có phiên sạc nào"}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  filterRow: {
    flexDirection: "row",
    padding: 16,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#e5e7eb",
    alignItems: "center",
  },
  filterActive: { backgroundColor: "#10b981" },
  filterText: { fontSize: 13, fontWeight: "600", color: "#6b7280" },
  filterTextActive: { color: "#fff" },
  sessionCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  sessionActive: { borderColor: "#06b6d4", borderWidth: 2 },
  sessionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sessionStation: { fontSize: 16, fontWeight: "bold", flex: 1 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  sessionDetails: { flexDirection: "row", gap: 16, marginTop: 8 },
  detail: { color: "#6b7280", fontSize: 13 },
  sessionFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  sessionTime: { color: "#9ca3af", fontSize: 12 },
  sessionAmount: { fontWeight: "bold", fontSize: 14, color: "#10b981" },
  stopButton: {
    backgroundColor: "#ef4444",
    borderRadius: 10,
    padding: 12,
    alignItems: "center",
    marginTop: 12,
  },
  stopButtonText: { color: "#fff", fontWeight: "bold" },
  empty: { padding: 40, alignItems: "center" },
  emptyText: { color: "#9ca3af", fontSize: 16 },
});
