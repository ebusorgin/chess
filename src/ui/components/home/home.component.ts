import { AfterViewInit, Component, OnDestroy } from '@angular/core';
import { Chart } from "chart.js";
import { Chart as ChartJS, LineController, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend } from 'chart.js';
import { DataService } from "../../data.service";
import { environment } from "../../environments/environment";
interface AdminLog {
  id: number;
  adminId: number;
  type: string;
  event: Record<string, any>;
  ip: string;
  browser: string;
  createdAt: string;
}

@Component({
  selector: 'app-home',
  standalone: false,
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})

export class HomeComponent implements AfterViewInit, OnDestroy {
  onlinePlayers: number = 0;
  waitMatch: number = 0;
  gamesPlayed: number = 0;
  gamesChart: any | null = null;
  adminLogs: AdminLog[] = [];



  private intervalId: any = null;
  private modeColors: Record<string, { border: string; background: string }> = {
    "online": { border: "#007BFF", background: "rgba(0, 123, 255, 0.2)" },
    "private": { border: "#28A745", background: "rgba(40, 167, 69, 0.2)" },
    "ai": { border: "#FFC107", background: "rgba(255, 193, 7, 0.2)" },
    "unknown": { border: "#6C757D", background: "rgba(108, 117, 125, 0.2)" }
  };

  constructor(private dataService: DataService) {
    ChartJS.register(LineController, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);
  }

  ngAfterViewInit(): void {
    this.getActivity();
    this.getOnline()
    this.intervalId = setInterval(this.getOnline.bind(this), 5000);
  }

  ngOnDestroy(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }
  getEventKeys(obj: any): string[] {
    return obj ? Object.keys(obj) : [];
  }
  calculateGamesPlayedToday(modesData: Record<string, number[]>): number {
    return Object.values(modesData).reduce((total, gamesArray) => {
      const lastDayGames = gamesArray[gamesArray.length - 1] || 0;
      return total + lastDayGames;
    }, 0);
  }








  getOnline() {
    this.dataService.sendRequest('GET', `${environment.apiUrl}/get_online_users`).subscribe(
        (res: any) => {
          this.onlinePlayers = res.online;
          this.waitMatch = res.waitMatch;
        },
        (err: any) => {
          console.error('Error loading online players', err);
        }
    );
  }

  getActivity() {
    this.dataService.sendRequest('GET', `${environment.apiUrl}/get_activity`).subscribe(
        (res: any) => {
          const modesData = res?.gamesPlayed?.modes ?? {};
          this.gamesPlayed = this.calculateGamesPlayedToday(modesData);
          this.adminLogs = res?.adminLogs ?? [];
          this.createGamesChart(modesData);
        },
        err => {
          console.error('Error loading activity', err);
        }
    );
  }


  createGamesChart(modesData: Record<string, number[]>) {
    const today = new Date();
    const labels = Array.from({ length: 7 }).map((_, i) => {
      const date = new Date();
      date.setDate(today.getDate() - (6 - i));
      return `${date.getDate()} ${date.toLocaleString('ru-RU', { month: 'short' })}`;
    });

    const datasets = Object.keys(modesData).map(mode => ({
      label: mode,
      data: modesData[mode],
      borderColor: this.modeColors[mode]?.border || "#000000",
      backgroundColor: this.modeColors[mode]?.background || "rgba(0, 0, 0, 0.2)",
      fill: false
    }));

    if (this.gamesChart) {
      this.gamesChart.destroy();
    }

    const ctx = document.getElementById('gamesPlayedChart') as HTMLCanvasElement;
    if (!ctx) return;

    this.gamesChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          y: {
            beginAtZero: true
          }
        }
      }
    });
  }

}
