import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
    SwordsIcon,
    HeartIcon,
    ClockIcon,
    ZapIcon,
    BookOpenIcon,
    KeyboardIcon,
    ChevronRightIcon,
    Dice5Icon,
    LucideAngularModule,
} from 'lucide-angular';

@Component({
    selector: 'app-landing-page',
    imports: [RouterLink, TranslateModule, LucideAngularModule],
    templateUrl: './landing-page.html',
    styleUrl: './landing-page.scss',
})
export class LandingPage {
    readonly Swords = SwordsIcon;
    readonly Heart = HeartIcon;
    readonly Clock = ClockIcon;
    readonly Zap = ZapIcon;
    readonly BookOpen = BookOpenIcon;
    readonly Keyboard = KeyboardIcon;
    readonly ChevronRight = ChevronRightIcon;
    readonly Dice5 = Dice5Icon;

    features = [
        {
            icon: this.Swords,
            titleKey: 'landing.features.cards.initiative.title',
            descKey: 'landing.features.cards.initiative.description',
            imageKey: 'initiative',
        },
        {
            icon: this.Heart,
            titleKey: 'landing.features.cards.hp.title',
            descKey: 'landing.features.cards.hp.description',
            imageKey: 'hp',
        },
        {
            icon: this.Clock,
            titleKey: 'landing.features.cards.conditions.title',
            descKey: 'landing.features.cards.conditions.description',
            imageKey: 'conditions',
        },
        {
            icon: this.Zap,
            titleKey: 'landing.features.cards.spellSlots.title',
            descKey: 'landing.features.cards.spellSlots.description',
            imageKey: 'spells',
        },
        {
            icon: this.BookOpen,
            titleKey: 'landing.features.cards.encounters.title',
            descKey: 'landing.features.cards.encounters.description',
            imageKey: 'encounters',
        },
        {
            icon: this.Keyboard,
            titleKey: 'landing.features.cards.keyboard.title',
            descKey: 'landing.features.cards.keyboard.description',
            imageKey: 'keyboard',
        },
    ];
}
