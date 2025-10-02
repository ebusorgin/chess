import { AfterViewInit, Component, OnDestroy } from '@angular/core';
import { environment } from "../../environments/environment";
import {
  Chart as ChartJS,
  LineController,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from "chart.js";
import { DataService } from "../../data.service";

interface Metric {
  id: number;
  type: string;
  subject: string;
  value: number;
  period: number;
}

@Component({
  selector: 'app-metrics',
  templateUrl: './metrics.component.html',
  styleUrls: ['./metrics.component.css'],
  standalone: false,
})
export class MetricsComponent implements AfterViewInit, OnDestroy {
  metrics: Metric[] = [];

  subjectCharts: Record<string, ChartJS> = {};

  startDateTime: string;
  endDateTime: string;

  constructor(private dataService: DataService) {
    const now = new Date();

    const lastTime = new Date(now.getTime() - 6 * 60 * 60 * 1000);


    lastTime.setMinutes(0);
    lastTime.setSeconds(0);
    lastTime.setMilliseconds(0);


    this.startDateTime = new Date(
        lastTime.getTime() - lastTime.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);

    this.endDateTime = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);
    ChartJS.register(
        LineController,
        CategoryScale,
        LinearScale,
        PointElement,
        LineElement,
        Title,
        Tooltip,
        Legend
    );
  }

  ngAfterViewInit(): void {
    this.getMetrics();
  }

  ngOnDestroy(): void {
    this.destroyAllCharts();
  }

  get uniqueSubjects(): string[] {
    const subjects = this.metrics.map(m => m.subject);
    return Array.from(new Set(subjects)).sort();
  }

  getMetrics(): void {
    const params = {
      start: new Date(this.startDateTime).getTime(),
      end: new Date(this.endDateTime).getTime()
    };

    this.dataService.sendRequest('POST', `${environment.apiUrl}/get_metrics`, params)
        .subscribe({
          next: (res: any) => {
            this.metrics = res.metrics || [];
            setTimeout(() => {
              this.createChartsForAllSubjects();
            }, 0);
          },
          error: (err: any) => {
            console.error('Ошибка загрузки метрик', err);
            this.metrics = [];
          }
        });
  }

  createChartsForAllSubjects(): void {
    this.destroyAllCharts();

    this.uniqueSubjects.forEach(subject => {
      this.createSubjectChart(subject);
    });
  }

  createSubjectChart(subject: string): void {
    const subjectMetrics = this.metrics.filter(m => m.subject === subject);

    const allPeriods = Array.from(new Set(subjectMetrics.map(m => m.period))).sort((a, b) => a - b);

    const labels = allPeriods.map(ts => this.formatDate(ts));

    const allTypes = Array.from(new Set(subjectMetrics.map(m => m.type))).sort();

    const datasets = allTypes.map(type => {
      const metricsOfType = subjectMetrics.filter(m => m.type === type);
      const mapPeriodValue: Record<number, number> = {};
      metricsOfType.forEach(m => mapPeriodValue[m.period] = m.value);

      const dataArray = allPeriods.map(period => mapPeriodValue[period] || 0);

      return {
        label: type,
        data: dataArray,
        borderColor: this.getColorByType(type),
        backgroundColor: this.hexToRgba(this.getColorByType(type), 0.2),
        fill: true
      };
    });

    const canvasId = `chart_${subject}`;
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) {
      return;
    }

    this.subjectCharts[subject] = new ChartJS(canvas, {
      type: 'line',
      data: {
        labels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: true, position: 'top' }
        },
        scales: {
          x: {
            ticks: {
              autoSkip: false,
              maxRotation: 0,
              minRotation: 0
            }
          },
          y: {
            beginAtZero: true
          }
        }
      }
    });
  }

  destroyAllCharts(): void {
    Object.keys(this.subjectCharts).forEach(subject => {
      if (this.subjectCharts[subject]) {
        this.subjectCharts[subject].destroy();
      }
    });
    this.subjectCharts = {};
  }

  formatDate(ts: number): string {
    const d = new Date(ts);

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');

    return `${day}.${month}.${year} ${hours}:${minutes}`;
  }


  getColorByType(type: string): string {
    if (type.includes('_avg') || type === 'avg') {
      return '#4a90e2';
    }

    if (type.includes('_max') || type === 'max') {
      return '#d9534f';
    }

    if (type.includes('_min') || type === 'min') {
      return '#5cb85c';
    }

    if (type.includes('_cnt') || type === 'cnt') {
      return '#ca9e5c';
    }

    return this.getRandomColor();
  }

  private getRandomColor(): string {
    const randomInt = Math.floor(Math.random() * 0xFFFFFF);
    const hex = randomInt.toString(16).padStart(6, '0');
    return `#${hex}`;
  }


  hexToRgba(hex: string, alpha: number): string {
    let c = hex.replace('#', '');
    if (c.length === 3) {
      c = c.split('').map(ch => ch + ch).join('');
    }
    const r = parseInt(c.substring(0, 2), 16);
    const g = parseInt(c.substring(2, 4), 16);
    const b = parseInt(c.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
