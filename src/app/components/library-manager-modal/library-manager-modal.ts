import {
    ChangeDetectorRef,
    Component,
    ElementRef,
    EventEmitter,
    HostListener,
    Input,
    OnDestroy,
    OnInit,
    Output,
    ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Combatant, CombatantSpellSlotLevel, CombatantType } from '../../core/entities/combatant';
import { CombatantPreset } from '../../core/entities/combatant-preset';
import {
    BookMarkedIcon,
    DownloadIcon,
    LucideAngularModule,
    LoaderIcon,
    PencilIcon,
    PlusIcon,
    SaveIcon,
    SearchIcon,
    SwordsIcon,
    Trash2Icon,
    UploadIcon,
} from 'lucide-angular';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/i18n/language.service';
import { SupportedLanguage } from '../../core/i18n/i18n';
import { LibraryStorageService } from '../../core/library/library-storage.service';
import { LibrarySerializerService } from '../../core/library/library-serializer.service';
import { ModalFocusTrapDirective } from '../../shared/modal-focus-trap.directive';
import { MODAL_ANIMATION_DIRECTIVES } from '../../shared/modal-animation.directive';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 180;
const SEARCH_MIN_CHARS = 1;
const SUCCESS_MESSAGE_DURATION_MS = 3200;
const ERROR_MESSAGE_DURATION_MS = 5600;

@Component({
    selector: 'app-library-manager-modal',
    imports: [
        CommonModule,
        FormsModule,
        LucideAngularModule,
        TranslatePipe,
        ModalFocusTrapDirective,
        MODAL_ANIMATION_DIRECTIVES,
    ],
    templateUrl: './library-manager-modal.html',
    styleUrl: './library-manager-modal.scss',
})
export class LibraryManagerModal implements OnInit, OnDestroy {
    @Input() combatantToSave: Combatant | undefined;

    @Output() close = new EventEmitter<void>();
    @Output() loadPresets = new EventEmitter<
        { presets: CombatantPreset[]; quantity: number; rollInitiative: boolean }[]
    >();

    libraryName = '';
    presets: CombatantPreset[] = [];
    messageKey: string | null = null;
    messageTone: 'success' | 'error' = 'success';

    editingPreset: CombatantPreset | undefined;
    presetFormName = '';
    presetFormPresetName = '';
    presetFormType: CombatantType = 'NPC';
    presetFormAc = 10;
    presetFormHp = 1;
    presetFormInitiativeBonus = 0;
    presetFormSpellSlots: CombatantSpellSlotLevel[] = [];

    loadingPresetId: string | null = null;
    loadQuantity = 1;
    loadRollInitiative = false;

    showDirtyConfirm = false;
    pendingImportFile: File | null = null;

    importLoading = false;

    activeView: 'browse' | 'manage' = 'browse';
    showPresetForm = false;
    confirmingDeletePresetId: string | null = null;

    searchQuery = '';
    visibleCount = PAGE_SIZE;
    private searchTimeout: ReturnType<typeof setTimeout> | null = null;
    private messageTimeout: ReturnType<typeof setTimeout> | null = null;
    protected pendingSearchQuery = '';

    @ViewChild('searchInput') set searchInput(input: ElementRef<HTMLInputElement> | undefined) {
        if (!input) return;
        setTimeout(() => input.nativeElement.focus());
    }
    @ViewChild('presetNameInput') set presetNameInput(
        input: ElementRef<HTMLInputElement> | undefined,
    ) {
        if (!input) return;

        setTimeout(() => {
            input.nativeElement.focus();
            input.nativeElement.select();
        });
    }
    @ViewChild('loadQuantityInput') set loadQuantityInput(
        input: ElementRef<HTMLInputElement> | undefined,
    ) {
        if (!input) return;

        setTimeout(() => {
            input.nativeElement.focus();
            input.nativeElement.select();
        });
    }

    constructor(
        protected languageService: LanguageService,
        private libraryStorage: LibraryStorageService,
        private librarySerializer: LibrarySerializerService,
        private changeDetector: ChangeDetectorRef,
    ) {}

    ngOnInit() {
        const library = this.libraryStorage.loadLibrary();

        if (library) {
            this.libraryName = library.name;
            this.presets = library.presets;
        }

        if (this.combatantToSave) {
            this.prefillFromCombatant(this.combatantToSave);
        }
    }

    ngOnDestroy() {
        if (this.messageTimeout) clearTimeout(this.messageTimeout);
        if (this.searchTimeout) clearTimeout(this.searchTimeout);
    }

    saveLibrary() {
        const name = this.libraryName.trim();

        if (!name) {
            this.setMessage('library.nameRequired', 'error');
            return;
        }

        const library = this.librarySerializer.buildLibrary(name, this.presets);
        const savedLibrary = { id: crypto.randomUUID(), ...library };

        this.libraryStorage.persistLibrary(savedLibrary);
        this.libraryStorage.markClean();
        this.libraryStorage.setLoadedFileName(null);
        this.setMessage('library.saved', 'success');
    }

    savePreset() {
        const presetName = this.presetFormPresetName.trim();

        if (!presetName) {
            this.setMessage('library.presetNameRequired', 'error');
            return;
        }

        const preset: CombatantPreset = {
            id: this.editingPreset?.id ?? crypto.randomUUID(),
            presetName,
            name: this.presetFormName.trim(),
            type: this.presetFormType,
            armorClass: Math.max(1, this.presetFormAc),
            maxHp: Math.max(1, this.presetFormHp),
            initiativeBonus: this.presetFormInitiativeBonus,
            spellSlots: this.presetFormSpellSlots.length
                ? this.presetFormSpellSlots.map((slot) => ({ ...slot }))
                : undefined,
        };

        this.presets = this.libraryStorage.savePreset(preset);
        this.clearPresetForm();
        this.resetPagination();
        this.activeView = 'browse';
        this.setMessage('library.presetSaved', 'success');
    }

    editPreset(preset: CombatantPreset) {
        this.activeView = 'manage';
        this.showPresetForm = true;
        this.confirmingDeletePresetId = null;
        this.editingPreset = preset;
        this.presetFormPresetName = preset.presetName;
        this.presetFormName = preset.name;
        this.presetFormType = preset.type;
        this.presetFormAc = preset.armorClass;
        this.presetFormHp = preset.maxHp;
        this.presetFormInitiativeBonus = preset.initiativeBonus;
        this.presetFormSpellSlots = preset.spellSlots?.map((slot) => ({ ...slot })) ?? [];
    }

    requestDeletePreset(id: string) {
        this.confirmingDeletePresetId = id;
        this.loadingPresetId = null;
    }

    cancelDeletePreset() {
        this.confirmingDeletePresetId = null;
    }

    confirmDeletePreset(id: string) {
        this.presets = this.libraryStorage.deletePreset(id);
        this.confirmingDeletePresetId = null;

        if (this.editingPreset?.id === id) {
            this.clearPresetForm();
        }

        this.resetPagination();
        this.setMessage('library.presetDeleted', 'success');
    }

    toggleLoadPreset(presetId: string) {
        if (this.loadingPresetId === presetId) {
            this.loadingPresetId = null;
        } else {
            this.loadingPresetId = presetId;
            this.confirmingDeletePresetId = null;
            this.loadQuantity = 2;
            this.loadRollInitiative = false;
        }
    }

    confirmLoadPreset(preset: CombatantPreset) {
        const quantity = Math.max(1, Math.min(50, Math.floor(this.loadQuantity) || 1));

        this.loadPresets.emit([
            {
                presets: [preset],
                quantity,
                rollInitiative: this.loadRollInitiative,
            },
        ]);

        this.loadingPresetId = null;
        this.setMessage('library.loaded', 'success');
    }

    addSinglePreset(preset: CombatantPreset) {
        this.loadQuantity = 1;
        this.loadRollInitiative = false;
        this.confirmLoadPreset(preset);
    }

    openNewPresetForm() {
        this.activeView = 'manage';
        this.confirmingDeletePresetId = null;
        this.clearPresetForm();
        this.showPresetForm = true;
    }

    exportLibrary() {
        if (!this.presets.length) {
            this.setMessage('library.noPresetsToExport', 'error');
            return;
        }

        const name = this.libraryName.trim() || this.defaultLibraryName();
        const library = this.librarySerializer.buildLibrary(name, this.presets);

        this.librarySerializer.downloadLibrary(library);
        this.libraryStorage.markClean();
        this.libraryStorage.setLoadedFileName(this.librarySerializer.slugify(name) + '.json');
        this.setMessage('library.exported', 'success');
    }

    importLibraryFile(event: Event) {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];

        if (!file) return;

        input.value = '';

        if (this.libraryStorage.isDirty()) {
            this.pendingImportFile = file;
            this.showDirtyConfirm = true;
        } else {
            this.readAndApplyImport(file);
        }
    }

    confirmImportSaveAndLoad() {
        if (this.pendingImportFile) {
            this.saveLibrary();
            this.readAndApplyImport(this.pendingImportFile);
        }

        this.showDirtyConfirm = false;
        this.pendingImportFile = null;
    }

    confirmImportDiscard() {
        if (this.pendingImportFile) {
            this.libraryStorage.markClean();
            this.readAndApplyImport(this.pendingImportFile);
        }

        this.showDirtyConfirm = false;
        this.pendingImportFile = null;
    }

    confirmImportCancel() {
        this.showDirtyConfirm = false;
        this.pendingImportFile = null;
    }

    prefillFromCombatant(combatant: Combatant) {
        this.activeView = 'manage';
        this.showPresetForm = true;
        this.editingPreset = undefined;
        this.presetFormPresetName = combatant.name;
        this.presetFormName = '';
        this.presetFormType = combatant.type;
        this.presetFormAc = combatant.armorClass;
        this.presetFormHp = combatant.maxHp;
        this.presetFormInitiativeBonus = combatant.initiative;
        this.presetFormSpellSlots = combatant.spellSlots?.map((slot) => ({ ...slot })) ?? [];
    }

    onSearchInput(value: string) {
        this.pendingSearchQuery = value;

        if (this.searchTimeout) {
            clearTimeout(this.searchTimeout);
        }

        this.searchTimeout = setTimeout(() => {
            this.searchQuery = this.pendingSearchQuery;
            this.visibleCount = PAGE_SIZE;
            this.changeDetector.markForCheck();
        }, SEARCH_DEBOUNCE_MS);
    }

    get filteredPresets(): CombatantPreset[] {
        const query = this.searchQuery.trim().toLowerCase();

        if (query.length < SEARCH_MIN_CHARS) {
            return this.presets;
        }

        return this.presets.filter(
            (preset) =>
                preset.presetName.toLowerCase().includes(query) ||
                preset.name.toLowerCase().includes(query),
        );
    }

    get displayedPresets(): CombatantPreset[] {
        return this.filteredPresets.slice(0, this.visibleCount);
    }

    get hasMorePresets(): boolean {
        return this.visibleCount < this.filteredPresets.length;
    }

    loadMorePresets() {
        this.visibleCount += PAGE_SIZE;
    }

    onPresetsScroll(event: Event) {
        const el = event.target as HTMLElement;
        const threshold = 80;

        if (el.scrollHeight - el.scrollTop - el.clientHeight < threshold && this.hasMorePresets) {
            this.loadMorePresets();
        }
    }

    get loadedFileName(): string | null {
        return this.libraryStorage.getLoadedFileName();
    }

    get isDirty(): boolean {
        return this.libraryStorage.isDirty();
    }

    @HostListener('document:keydown.escape', ['$event'])
    handleEscape(event: Event) {
        event.preventDefault();

        if (this.showDirtyConfirm) {
            this.confirmImportCancel();
            return;
        }

        if (this.loadingPresetId) {
            this.loadingPresetId = null;
            return;
        }

        if (this.confirmingDeletePresetId) {
            this.cancelDeletePreset();
            return;
        }

        this.close.emit();
    }

    private readAndApplyImport(file: File) {
        this.importLoading = true;

        const reader = new FileReader();

        reader.onload = () => {
            try {
                const json = String(reader.result ?? '');
                const fallbackName = file.name.replace(/\.json$/i, '') || this.defaultLibraryName();

                this.applyImport(json, fallbackName);
            } catch {
                this.setMessage('library.invalidFile', 'error');
            } finally {
                this.importLoading = false;
                this.changeDetector.markForCheck();
            }
        };

        reader.onerror = () => {
            this.setMessage('library.invalidFile', 'error');
            this.importLoading = false;
            this.changeDetector.markForCheck();
        };

        reader.readAsText(file);
    }

    private applyImport(json: string, fallbackName: string) {
        const library = this.librarySerializer.parseLibraryJson(json, fallbackName);

        this.libraryName = library.name;
        this.presets = library.presets;
        this.activeView = 'browse';
        this.showPresetForm = false;

        const savedLibrary = { id: crypto.randomUUID(), ...library };

        this.libraryStorage.persistLibrary(savedLibrary);
        this.libraryStorage.markClean();
        this.libraryStorage.setLoadedFileName(fallbackName);
        this.resetPagination();
        this.setMessage('library.imported', 'success');
    }

    clearPresetForm() {
        this.editingPreset = undefined;
        this.presetFormPresetName = '';
        this.presetFormName = '';
        this.presetFormType = 'NPC';
        this.presetFormAc = 10;
        this.presetFormHp = 1;
        this.presetFormInitiativeBonus = 0;
        this.presetFormSpellSlots = [];
        this.showPresetForm = false;
    }

    private resetPagination() {
        this.visibleCount = PAGE_SIZE;
        this.searchQuery = '';
        this.pendingSearchQuery = '';
    }

    private setMessage(key: string, tone: 'success' | 'error') {
        if (this.messageTimeout) clearTimeout(this.messageTimeout);

        this.messageKey = key;
        this.messageTone = tone;
        this.messageTimeout = setTimeout(
            () => {
                this.messageKey = null;
                this.messageTimeout = null;
                this.changeDetector.markForCheck();
            },
            tone === 'error' ? ERROR_MESSAGE_DURATION_MS : SUCCESS_MESSAGE_DURATION_MS,
        );
    }

    private defaultLibraryName(): string {
        const labels: Record<SupportedLanguage, string> = {
            'pt-BR': 'Biblioteca',
            es: 'Biblioteca',
            'en-US': 'Library',
        };

        return `${labels[this.languageService.currentLanguage]} ${new Date().toLocaleDateString(this.languageService.currentLanguage)}`;
    }

    protected readonly BookMarkedIcon = BookMarkedIcon;
    protected readonly DownloadIcon = DownloadIcon;
    protected readonly LoaderIcon = LoaderIcon;
    protected readonly PencilIcon = PencilIcon;
    protected readonly PlusIcon = PlusIcon;
    protected readonly SaveIcon = SaveIcon;
    protected readonly SearchIcon = SearchIcon;
    protected readonly SwordsIcon = SwordsIcon;
    protected readonly Trash2Icon = Trash2Icon;
    protected readonly UploadIcon = UploadIcon;
}
