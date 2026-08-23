"use client";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Chart } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

type Point = { date: string; revenue: number; energy: number; count: number };

export default function RevenueChart({ data }: { data: Point[] }) {
  const labels = data.map((d) => d.date);

  return (
    <div style={{ position: "relative", height: 350, width: "100%" }}>
      <Chart
        type="bar"
        data={{
          labels,
          datasets: [
            {
              type: "bar" as const,
              label: "Doanh thu (₫)",
              data: data.map((d) => d.revenue),
              backgroundColor: "rgba(16, 185, 129, 0.8)",
              hoverBackgroundColor: "rgba(5, 150, 105, 0.95)",
              borderRadius: 8,
              yAxisID: "y",
              order: 2,
            },
            {
              type: "line" as const,
              label: "Điện năng (kWh)",
              data: data.map((d) => d.energy),
              borderColor: "rgb(6, 182, 212)",
              backgroundColor: "rgba(6, 182, 212, 0.15)",
              borderWidth: 2.5,
              tension: 0.35,
              fill: true,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: "rgb(6, 182, 212)",
              yAxisID: "y1",
              order: 1,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: {
              position: "top",
              labels: {
                font: { family: "Space Grotesk, sans-serif", size: 12, weight: 600 },
                usePointStyle: true,
                padding: 16,
              },
            },
            tooltip: {
              backgroundColor: "rgba(15, 23, 42, 0.95)",
              titleFont: { family: "Space Grotesk, sans-serif", size: 13, weight: 700 },
              bodyFont: { family: "ui-monospace, monospace", size: 12 },
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: (ctx) => {
                  const v = ctx.parsed.y ?? 0;
                  if (ctx.dataset.yAxisID === "y")
                    return ` 💰 Doanh thu: ${v.toLocaleString("vi-VN")} ₫`;
                  return ` ⚡ Điện năng: ${v.toFixed(1)} kWh`;
                },
              },
            },
          },
          scales: {
            y: {
              type: "linear",
              position: "left",
              title: {
                display: true,
                text: "Doanh thu (₫)",
                font: { family: "Space Grotesk, sans-serif", size: 11, weight: 600 },
              },
              ticks: {
                callback: (val) => Number(val).toLocaleString("vi-VN"),
                font: { family: "ui-monospace, monospace", size: 10 },
              },
              grid: {
                color: "rgba(148, 163, 184, 0.12)",
              },
            },
            y1: {
              type: "linear",
              position: "right",
              title: {
                display: true,
                text: "Sản lượng kWh",
                font: { family: "Space Grotesk, sans-serif", size: 11, weight: 600 },
              },
              ticks: {
                font: { family: "ui-monospace, monospace", size: 10 },
              },
              grid: { drawOnChartArea: false },
            },
            x: {
              ticks: {
                font: { family: "Space Grotesk, sans-serif", size: 11, weight: 500 },
              },
              grid: {
                color: "rgba(148, 163, 184, 0.08)",
              },
            },
          },
        }}
      />
    </div>
  );
}
