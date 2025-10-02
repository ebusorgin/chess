import {Component, OnInit} from '@angular/core';
import {DataService} from '../../data.service';

@Component({
    selector: 'root',
    templateUrl: './main.component.html',
    styleUrls: ['./main.component.css'],
    standalone: false,
})
export class MainComponent implements OnInit{

    constructor(public dataService: DataService) {}

    ngOnInit() {
        this.dataService.checkAuth()
    }
    getRoleName(role: string | null): string {
        switch (role) {
            case 'admin': return 'Администратор';
            case 'editor': return 'Редактор';
            case 'viewer': return 'Зритель';
            default: return 'Гость';
        }
    }

}
