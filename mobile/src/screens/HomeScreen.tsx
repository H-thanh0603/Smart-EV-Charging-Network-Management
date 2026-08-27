import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  RefreshControl,
} from "react-native";
import { useStationStore, useSessionStore, useWalletStore } from "../hooks/useStore";

const STATUS_COLORS: Record<string, string> = {
  AVAILABLE: "#10b981",
  OCCUPIED: "#f59e0b",
  CHARGING: "#06b6d4",
  MAINTENANCE: "#ef4444",
};

export default function HomeScreen({ navigation }: any) {
  const { stations, isLoading, fetchStations } = useStationStore();
  const { activeSession } = useSessionStore();
  const { balance, fetchWallet } = useWalletStore();
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchStations();
    fetchWallet();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStations();
    await fetchWallet();
    setRefreshing(false);
  };

  const filteredStations = stations.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.address.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>V-GREEN</Text>
          <Text style={styles.subtitle}>Tìm trạm sạc gần bạn</Text>
        </View>
        <TouchableOpacity
          style={styles.walletBadge}
          onPress={() => navigation.navigate("Wallet")}
        >
          <Text style={styles.walletAmount}>
            {balance.toLocaleString("vi-VN")} ₫
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active Session Banner */}
      {activeSession && (
        <TouchableOpacity
          style={styles.activeSession}
          onPress={() => navigation.navigate("Sessions")}
        >
          <Text style={styles.activeSessionText}>
            ⚡ Đang sạc — {activeSession.energyKwh?.toFixed(1) || 0} kWh
          </Text>
          <Text style={styles.activeSessionArrow}>→</Text>
        </TouchableOpacity>
      )}

      {/* Search */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm trạm sạc..."
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Station List */}
      <FlatList
        data={filteredStations}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.stationCard}
            onPress={() => navigation.navigate("StationDetail", { station: item })}
          >
            <View style={styles.stationHeader}>
              <Text style={styles.stationName}>{item.name}</Text>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: STATUS_COLORS[item.status] || "#6b7280" },
                ]}
              >
                <Text style={styles.statusText}>
                  {item.availableSlots}/{item.totalSlots} trống
                </Text>
              </View>
            </View>
            <Text style={styles.stationAddress}>
              📍 {item.address}, {item.city}
            </Text>
            <View style={styles.stationMeta}>
              <Text style={styles.metaText}>⭐ {item.rating || "N/A"}</Text>
              <Text style={styles.metaText}>🔌 {item.slots?.length || 0} trụ</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {isLoading ? "Đang tải..." : "Không tìm thấy trạm nào"}
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    paddingTop: 60,
    backgroundColor: "#10b981",
  },
  greeting: { fontSize: 24, fontWeight: "bold", color: "#fff" },
  subtitle: { fontSize: 14, color: "#d1fae5", marginTop: 2 },
  walletBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  walletAmount: { color: "#fff", fontWeight: "bold", fontSize: 14 },
  activeSession: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
    margin: 16,
    marginBottom: 0,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#10b981",
  },
  activeSessionText: { color: "#10b981", fontWeight: "bold", fontSize: 14 },
  activeSessionArrow: { color: "#10b981", fontSize: 18 },
  searchContainer: { padding: 16, paddingBottom: 8 },
  searchInput: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  stationCard: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginVertical: 6,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  stationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stationName: { fontSize: 16, fontWeight: "bold", flex: 1 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { color: "#fff", fontSize: 12, fontWeight: "bold" },
  stationAddress: { color: "#6b7280", fontSize: 14, marginTop: 8 },
  stationMeta: { flexDirection: "row", gap: 16, marginTop: 8 },
  metaText: { color: "#9ca3af", fontSize: 13 },
  empty: { padding: 40, alignItems: "center" },
  emptyText: { color: "#9ca3af", fontSize: 16 },
});
