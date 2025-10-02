import { Component, OnInit } from '@angular/core';
import { DataService } from '../../data.service';
import { environment } from '../../environments/environment';

@Component({
    selector: 'app-settings',
    templateUrl: './settings.component.html',
    styleUrls: ['./settings.component.css'],
    standalone: false,
})
export class SettingsComponent implements OnInit {
    envVariables: { key: string; value: string; originalValue: string; changed: boolean }[] = [];
    isSaveDisabled: boolean = true;
    showModal: boolean = false;
    comment: string = '';
    ipAddress: string = '';
    browserInfo: string = '';

    constructor(private dataService: DataService) {}

    ngOnInit(): void {
        this.loadEnvVariables();
        this.getIpAddress();
        this.browserInfo = navigator.userAgent;
    }

    loadEnvVariables(): void {
        this.dataService.sendRequest('GET', `${environment.apiUrl}/get_enviroments`)
            .subscribe(
                (res: any) => {
                    this.envVariables = Object.keys(res).map(key => ({
                        key,
                        value: res[key],
                        originalValue: res[key],
                        changed: false
                    }));
                    this.isSaveDisabled = true;
                },
                err => {
                    console.error('Ошибка при загрузке переменных окружения', err);
                }
            );
    }

    onValueChange(variable: any): void {
        variable.changed = variable.value !== variable.originalValue;
        this.isSaveDisabled = !this.envVariables.some(v => v.changed);
    }

    openConfirmationModal(): void {
        this.showModal = true;
    }

    closeModal(): void {
        this.showModal = false;
        this.comment = '';
    }

    getIpAddress(): void {
        fetch('https://api64.ipify.org?format=json')
            .then(response => response.json())
            .then(data => this.ipAddress = data.ip)
            .catch(error => console.error('Ошибка при получении IP:', error));
    }

    onSaveConfirmed(): void {
        if (!this.comment.trim()) return;

        const updatedEnv = this.envVariables
            .filter(variable => variable.changed)
            .reduce((acc, curr) => {
                acc[curr.key] = curr.value;
                return acc;
            }, {} as Record<string, string>);

        const payload = {
            environments: updatedEnv,
            comment: this.comment,
            ipAddress: this.ipAddress,
            browserInfo: this.browserInfo
        };

        this.dataService.sendRequest('POST', `${environment.apiUrl}/update_environments`, payload)
            .subscribe(
                response => {
                    this.envVariables.forEach(variable => {
                        variable.originalValue = variable.value;
                        variable.changed = false;
                    });
                    this.isSaveDisabled = true;
                    this.closeModal();
                },
                error => {
                    console.error('Ошибка при сохранении изменений', error);
                }
            );
    }
}
