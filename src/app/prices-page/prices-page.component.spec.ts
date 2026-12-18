import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

import { IGX_CARD_DIRECTIVES, IgxAvatarComponent, IgxIconComponent, IGX_INPUT_GROUP_DIRECTIVES, IGX_SELECT_DIRECTIVES } from 'igniteui-angular';
import { PricesPageComponent } from './prices-page.component';
import { FAQ, faqFor } from '../shared/faq/faq.component';
import business from '../../data/business.json';
import { Router, provideRouter } from '@angular/router';
import { I18nService } from '../i18n/i18n.service';
import { AnalyticsService } from '../services/analytics.service';

describe('PricesPageComponent', () => {
  let component: PricesPageComponent;
  let fixture: ComponentFixture<PricesPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PricesPageComponent, NoopAnimationsModule, FormsModule, ReactiveFormsModule, IGX_CARD_DIRECTIVES, IgxAvatarComponent, IgxIconComponent, IGX_INPUT_GROUP_DIRECTIVES, IGX_SELECT_DIRECTIVES],
      providers: [provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PricesPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('reports „order with this estimate“ as a quote click, and tells the form the lead came from it', () => {
    const track = spyOn(TestBed.inject(AnalyticsService), 'track');
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    component.navigateWithEstimate();

    expect(track).toHaveBeenCalledOnceWith('quote_click', { cta_location: 'price_calculator' });
    expect(navigate.calls.mostRecent().args[1]?.state?.['leadSource']).toBe('price_calculator');
  });

  // Info cards (src/app/_info-card.scss, AI_INSTRUCTIONS.md § Info cards): icon
  // and tier name in the igx-card-header, price and description in the content.
  it('builds the tier cards as Ignite UI info cards', () => {
    const cards = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.tiers-grid:not(.model-grid) igx-card'));
    expect(cards.length).toBe(component.tiers.length);
    cards.forEach((card, i) => {
      const tier = component.tiers[i];
      expect(card.querySelector('igx-card-header > .igx-card-header__thumbnail igx-avatar igx-icon')?.textContent?.trim())
        .withContext(tier.id).toBe(tier.icon);
      expect(card.querySelector('igx-card-header [igxCardHeaderTitle]')?.textContent?.trim().length).withContext(tier.id).toBeGreaterThan(0);
      expect(card.querySelector('igx-card-content .tier-price-num')?.textContent?.trim()).toBe(tier.pricePerTenGrams.toFixed(2));
      expect(card.querySelector('igx-card-content > p')?.textContent?.trim().length).withContext(tier.id).toBeGreaterThan(10);
    });
    expect(cards.filter(card => card.querySelector('.tier-badge')).length).withContext('one featured tier').toBe(1);
  });

  describe('minimum order', () => {
    const el = (): HTMLElement => fixture.nativeElement;

    it('charges the minimum order when the weight price is below it', () => {
      component.selectTier('single-basic');
      component.grams = 10; // 10 g / 10 × 1.80 € = 1.80 €
      fixture.detectChanges();

      expect(component.weightPrice).toBeCloseTo(1.8, 5);
      expect(component.totalPrice).toBe('15.00');
      expect(el().querySelector('[data-testid="calc-minimum"]')).withContext('minimum notice').not.toBeNull();
      expect(el().querySelector('[data-testid="calc-minimum"] igx-icon')).withContext('Ignite icon').not.toBeNull();
    });

    it('uses the weight price once it reaches the minimum', () => {
      component.selectTier('single-basic');
      component.grams = 100; // 18.00 €
      fixture.detectChanges();

      expect(component.totalPrice).toBe('18.00');
      expect(el().querySelector('[data-testid="calc-minimum"]')).toBeNull();
    });

    it('keeps an empty order at 0.00 € instead of the minimum', () => {
      component.grams = 0;
      fixture.detectChanges();
      expect(component.totalPrice).toBe('0.00');
      expect(component.minimumApplies).toBeFalse();
    });

    it('always states the minimum order value', () => {
      expect(el().querySelector('[data-testid="calc-minimum-rule"]')?.textContent).toContain('15.00 €');
    });

    it('matches the minimum order in business.json (the source for all copy)', () => {
      expect(component.minimumOrder).toBe(business.pricing.minimumOrder);
      expect(business.facts.join(' ')).toContain(`Минималната стойност на поръчка е ${component.minimumOrder} €`);
    });
  });

  it('prices its tiers exactly as business.json does', () => {
    expect(component.tiers.map(t => t.pricePerTenGrams)).toEqual(business.pricing.perTenGrams);
  });

  describe('price of the model', () => {
    const { modelling } = business.pricing;
    const section = (): HTMLElement => fixture.nativeElement.querySelector('[data-testid="model-price"]');

    it('shows the four amounts from business.json as Ignite UI info cards', () => {
      const cards = Array.from(section().querySelectorAll('.model-grid igx-card'));
      expect(cards.map(card => card.querySelector('igx-card-content .tier-price-num')?.textContent?.trim())).toEqual(
        [modelling.figure, modelling.figureExclusive, modelling.samplePrint, modelling.seriesPrintPerPiece].map(String));
      cards.forEach((card, i) => {
        const item = component.modelPrices[i];
        expect(card.querySelector('igx-card-header igx-avatar igx-icon')?.textContent?.trim()).withContext(item.id).toBe(item.icon);
        expect(card.querySelector('igx-card-header [igxCardHeaderTitle]')?.textContent?.trim().length).withContext(item.id).toBeGreaterThan(0);
      });
    });

    it('says what the price is based on and leaves no unfilled {placeholder}', () => {
      expect(section().textContent).toContain(`${modelling.hours} часа работа по ${modelling.hourlyRate} € на час`);
      expect(section().textContent).not.toMatch(/\{\w+\}/);
    });

    // One figurine costs the sample price and a batch comes to about the batch
    // price per piece — the section and the calculator must not disagree.
    it('agrees with the calculator on the sample and the batch', () => {
      component.selectTier('single-complex');
      component.grams = modelling.figureGrams;
      expect(Number(component.totalPrice)).toBe(modelling.samplePrint);

      const pieces = 12;
      component.grams = modelling.figureGrams * pieces;
      expect(Math.round(Number(component.totalPrice) / pieces)).toBe(modelling.seriesPrintPerPiece);
    });

    it('says twice that the prices are only indicative: under the tiers and in the section', () => {
      const text = 'Всички цени са ориентировъчни.';
      expect(fixture.nativeElement.querySelector('[data-testid="prices-indicative"]')?.textContent).toContain(text);
      expect(section().querySelector('.model-notes')?.textContent).toContain(text);
    });

    it('states the rights in an Ignite UI card, with links to the quote form and the terms', () => {
      const card = section().querySelector('igx-card[data-testid="model-rights"]');
      expect(card?.querySelectorAll('.rights-point igx-icon').length).toBe(component.modelRights.length);
      expect(card?.textContent).toContain('Не прехвърляме авторски права');
      const links = Array.from(card?.querySelectorAll('a[igxButton]') ?? []).map(a => a.getAttribute('href'));
      expect(links[0]).toMatch(/^\/contact\/?$/);
      expect(links[1]).toMatch(/^\/terms\/?#files$/);
    });
  });

  describe('FAQ', () => {
    it('shows the FAQ section with every question', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('app-faq section#faq')).withContext('<app-faq>').not.toBeNull();
      expect(el.querySelectorAll('app-faq igx-card').length).toBe(FAQ.length);
    });

    it('mirrors the visible FAQ 1:1 as FAQPage structured data', () => {
      const data = JSON.parse(document.getElementById('structured-data-jsonld')?.textContent ?? '{}');
      expect(data['@type']).toBe('FAQPage');
      expect(data.mainEntity.map((q: { name: string }) => q.name)).toEqual(FAQ.map(f => f.question));
      expect(data.mainEntity.map((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text)).toEqual(FAQ.map(f => f.answer));
    });
  });

  describe('in English (/en/prices/)', () => {
    let i18n: I18nService;

    beforeEach(async () => {
      i18n = TestBed.inject(I18nService);
      await i18n.use('en');
      fixture = TestBed.createComponent(PricesPageComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    afterEach(() => document.documentElement.setAttribute('lang', 'bg'));

    it('shows the calculator in English with the same arithmetic', () => {
      const el: HTMLElement = fixture.nativeElement;
      expect(el.querySelector('[data-testid="calc-total"]')?.textContent?.trim()).toBe(`€${component.totalPrice}`);
      expect(el.querySelector('[data-testid="calc-minimum-rule"]')?.textContent?.trim())
        .toContain(`Minimum order value: €${business.pricing.minimumOrder.toFixed(2)}.`);
    });

    it('shows the model prices in English with the same amounts', () => {
      const section: HTMLElement = fixture.nativeElement.querySelector('[data-testid="model-price"]');
      expect(section.textContent).toContain('Price of the model');
      expect(section.textContent).toContain(`at €${business.pricing.modelling.hourlyRate} per hour`);
      expect(section.querySelector('[data-testid="model-quote-btn"]')?.getAttribute('href')).toMatch(/^\/en\/contact\/?$/);
    });

    it('mirrors the English FAQ as FAQPage structured data', () => {
      const data = JSON.parse(document.getElementById('structured-data-jsonld')?.textContent ?? '{}');
      expect(data['@type']).toBe('FAQPage');
      expect(data.mainEntity.map((q: { name: string }) => q.name)).toEqual(faqFor(i18n).map(f => f.question));
    });
  });
});
