import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
  TextInput,
  Modal,
} from "react-native";
import { useWalletStore } from "../hooks/useStore";
import { api } from "../services/api";

const TRANSACTION_TYPE: Record<string, string> = {
  TOPUP: "Nạp tiền",
  CHARGE: "Thanh toán sạc",
  REFUND: "Hoàn tiền",
  VOUCHER: "Voucher",
  LOYALTY_REDEEM: "Đổi điểm",
};

const TRANSACTION_COLOR: Record<string, string> = {
  TOPUP: "#10b981",
  CHARGE: "#ef4444",
  REFUND: "#f59e0b",
  VOUCHER: "#8b5cf6",
  LOYALTY_REDEEM: "#06b6d4",
};

export default function WalletScreen({ navigation }: any) {
  const { balance, transactions, isLoading, fetchWallet, fetchTransactions } =
    useWalletStore();
  const [refreshing, setRefreshing] = useState(false);
  const [showDeposit, setShowDeposit] = useState(false);
  const [depositAmount, setDepositAmount] = useState("");

  useEffect(() => {
    fetchWallet();
    fetchTransactions();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchWallet();
    await fetchTransactions();
    setRefreshing(false);
  };

  const handleDeposit = async () => {
    const amount = parseInt(depositAmount, 10);
    if (!amount || amount < 10000) {
      Alert.alert("Lỗi", "Số tiền tối thiểu là 10.000 ₫");
      return;
    }
    try {
      const result = await api.depositFunds(amount, "VNPAY");
      if (result.paymentUrl) {
        // TODO: open WebView for VNPay
        Alert.alert("Thông báo", "Đã tạo liên kết thanh toán. Mở trình duyệt để hoàn tất.");
      }
      setShowDeposit(false);
      setDepositAmount("");
    } catch {
      Alert.alert("Lỗi", "Không thể tạo thanh toán");
    }
  };

  return (
    <View style={styles.container}>
      {/* Balance Card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Số dư ví</Text>
        <Text style={styles.balanceAmount}>{balance.toLocaleString("vi-VN")} ₫</Text>
        <TouchableOpacity
          style={styles.depositButton}
          onPress={() => setShowDeposit(true)}
        >
          <Text style={styles.depositButtonText}>+ Nạp tiền</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity style={styles.quickAction}>
          <Text style={styles.quickActionIcon}>💳</Text>
          <Text style={styles.quickActionLabel}>Thanh toán</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction}>
          <Text style={styles.quickActionIcon}>🎁</Text>
          <Text style={styles.quickActionLabel}>Voucher</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickAction}>
          <Text style={styles.quickActionIcon}>⭐</Text>
          <Text style={styles.quickActionLabel}>Điểm thưởng</Text>
        </TouchableOpacity>
      </View>

      {/* Transaction History */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Giao dịch gần đây</Text>
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item }) => (
            <View style={styles.transactionItem}>
              <View style={styles.transactionLeft}>
                <View
                  style={[
                    styles.transactionIcon,
                    {
                      backgroundColor:
                        TRANSACTION_COLOR[item.type] || "#9ca3af",
                    },
                  ]}
                >
                  <Text style={styles.transactionIconText}>
                    {item.type === "TOPUP" ? "+" : "-"}
                  </Text>
                </View>
                <View>
                  <Text style={styles.transactionType}>
                    {TRANSACTION_TYPE[item.type] || item.type}
                  </Text>
                  <Text style={styles.transactionNote} numberOfLines={1}>
                    {item.note || "—"}
                  </Text>
                </View>
              </View>
              <View style={styles.transactionRight}>
                <Text
                  style={[
                    styles.transactionAmount,
                    {
                      color:
                        item.type === "TOPUP" || item.type === "REFUND"
                          ? "#10b981"
                          : "#ef4444",
                    },
                  ]}
                >
                  {item.type === "TOPUP" || item.type === "REFUND" ? "+" : "-"}
                  {item.amount.toLocaleString("vi-VN")} ₫
                </Text>
                <Text style={styles.transactionTime}>
                  {new Date(item.createdAt).toLocaleDateString("vi-VN")}
                </Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {isLoading ? "Đang tải..." : "Chưa có giao dịch"}
              </Text>
            </View>
          }
        />
      </View>

      {/* Deposit Modal */}
      <Modal visible={showDeposit} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Nạp tiền vào ví</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Nhập số tiền (VND)"
              value={depositAmount}
              onChangeText={setDepositAmount}
              keyboardType="numeric"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowDeposit(false)}
              >
                <Text style={styles.modalCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalConfirm}
                onPress={handleDeposit}
              >
                <Text style={styles.modalConfirmText}>Nạp tiền</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },
  balanceCard: {
    margin: 16,
    padding: 24,
    backgroundColor: "#10b981",
    borderRadius: 16,
    alignItems: "center",
  },
  balanceLabel: { color: "#d1fae5", fontSize: 14 },
  balanceAmount: { color: "#fff", fontSize: 32, fontWeight: "bold", marginTop: 4 },
  depositButton: {
    marginTop: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  depositButtonText: { color: "#fff", fontWeight: "bold" },
  quickActions: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 16,
  },
  quickAction: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  quickActionIcon: { fontSize: 24 },
  quickActionLabel: { fontSize: 12, color: "#6b7280", marginTop: 4 },
  section: { flex: 1, padding: 16 },
  sectionTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 12 },
  transactionItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  transactionLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  transactionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  transactionIconText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  transactionType: { fontSize: 14, fontWeight: "600" },
  transactionNote: { fontSize: 12, color: "#9ca3af", marginTop: 2 },
  transactionRight: { alignItems: "flex-end" },
  transactionAmount: { fontWeight: "bold", fontSize: 14 },
  transactionTime: { fontSize: 11, color: "#9ca3af", marginTop: 2 },
  empty: { padding: 40, alignItems: "center" },
  emptyText: { color: "#9ca3af", fontSize: 16 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
  },
  modalTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 16 },
  modalInput: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    marginBottom: 16,
  },
  modalButtons: { flexDirection: "row", gap: 12 },
  modalCancel: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
  },
  modalCancelText: { color: "#6b7280", fontWeight: "bold" },
  modalConfirm: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#10b981",
    alignItems: "center",
  },
  modalConfirmText: { color: "#fff", fontWeight: "bold" },
});
