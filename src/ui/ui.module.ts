import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import {UiRoutingModule} from "./ui.routes";
import {provideAnimationsAsync} from "@angular/platform-browser/animations/async";
import {MainComponent} from "./components/main/main.component";
import {AuthComponent} from "./components/auth/auth.component";
import {CommonModule, NgOptimizedImage} from "@angular/common";
import {HttpClientModule} from "@angular/common/http";
import { UsersComponent } from './components/users/users.component';
import { MenuComponent } from './components/menu/menu.component';
import { HomeComponent } from './components/home/home.component';
import { UserProfileComponent } from './components/user-profile/user-profile.component';
import { FeedbacksComponent } from './components/feedbacks/feedbacks.component';
import { LogsComponent } from './components/logs/logs.component';
import { ApkComponent } from './components/apk/apk/apk.component';
import { ApkMainComponent } from './components/apk/apk-main/apk-main.component';
import { ApkSubscribeComponent } from './components/apk/apk-subscribe/apk-subscribe.component';
import { ApkPlayChoiceComponent } from './components/apk/apk-play-choice/apk-play-choice.component';
import { ApkFriendsComponent } from './components/apk/apk-friends/apk-friends.component';
import { SettingsComponent } from './components/settings/settings.component';
import { MetricsComponent } from './components/metrics/metrics.component';
import { GamesListComponent } from './components/games-list/games-list.component';


@NgModule({
    declarations: [
        MainComponent,
        AuthComponent,
        UsersComponent,
        MenuComponent,
        HomeComponent,
        UserProfileComponent,
        FeedbacksComponent,
        LogsComponent,
            ApkComponent,
            ApkMainComponent,
            ApkSubscribeComponent,
            ApkPlayChoiceComponent,
            ApkFriendsComponent,
            SettingsComponent,
            MetricsComponent,
            GamesListComponent,
    ],
    imports: [
        BrowserModule,
        UiRoutingModule,
        FormsModule,
        ReactiveFormsModule,
        CommonModule,
        HttpClientModule,
        FormsModule,
        NgOptimizedImage,


    ],
    providers: [
        provideAnimationsAsync(),


    ],
    schemas: [CUSTOM_ELEMENTS_SCHEMA],
    bootstrap: [MainComponent]
})
export class UiModule {}
