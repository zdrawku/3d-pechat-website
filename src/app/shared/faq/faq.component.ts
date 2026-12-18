import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IGX_CARD_DIRECTIVES, IgxIconButtonDirective, IgxIconComponent, IgxTooltipModule } from 'igniteui-angular';

import faqData from '../../../data/faq.json';
import type { FaqItem } from '../../models/faq.model';
import { I18nService } from '../../i18n/i18n.service';
import { TranslatePipe } from '../../i18n/translate.pipe';

/**
 * The Bulgarian FAQ — src/data/faq.json. Facts only from src/data/business.json
 * (CLAUDE.md Rule 5); faq.spec.ts guards it. Other languages' question/answer
 * copy lives in src/i18n/<lang>/content/faq.json, keyed by id (i18n.spec.ts guards it).
 */
export const FAQ: FaqItem[] = faqData;

/**
 * The FAQ in the page's language: each entry's question and answer from that
 * language's copy; ids, icons and order always from faq.json.
 */
export function faqFor(i18n: I18nService): FaqItem[] {
  const copy = i18n.content().faq;
  return FAQ.map((item) => (copy[item.id] ? { ...item, ...copy[item.id] } : item));
}

/**
 * „Често задавани въпроси“ — always-visible Q&A cards (design variant A of
 * AI-VISIBILITY-PLAN.md Phase 4, artifact in FEATURE-IDEAS-PLAN.md). Every
 * answer is in the prerendered HTML, so search engines and AI assistants can
 * quote it; the host page adds the matching FAQPage schema with
 * `faqPageSchema(faqFor(i18n))` from seo.service.ts. No accordion on
 * purpose: a collapsed panel keeps its answer out of the static HTML.
 */
@Component({
  selector: 'app-faq',
  imports: [IGX_CARD_DIRECTIVES, IgxIconComponent, IgxIconButtonDirective, IgxTooltipModule, TranslatePipe],
  templateUrl: './faq.component.html',
  styleUrls: ['./faq.component.scss']
})
export class FaqComponent {
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);

  /** The FAQ in the page's language. */
  protected readonly items = computed(() => faqFor(this.i18n));

  /** The entry whose link was just copied: its „#“ shows a check for 2 s. */
  protected readonly copiedId = signal<string | null>(null);
  private copiedReset: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copiedReset));
  }

  /**
   * The card's „#“: puts …/#faq-<id> in the address bar (replaceUrl, so no
   * history entry; the router's anchor scrolling brings the card in under the
   * navbar), then copies that URL. Same flow as the product cards' copy-link
   * button. Without a clipboard (plain HTTP, some in-app browsers) or when the
   * write is refused, the address bar still holds the link.
   */
  protected async copyLink(id: string): Promise<void> {
    const fragment = `faq-${id}`;
    await this.router.navigate([], { relativeTo: this.route, fragment, replaceUrl: true });

    const url = new URL(this.document.location.href);
    url.hash = fragment;
    const clipboard = this.document.defaultView?.navigator?.clipboard;
    if (!clipboard) {
      return;
    }
    try {
      await clipboard.writeText(url.href);
    } catch {
      return;
    }
    this.copiedId.set(id);
    clearTimeout(this.copiedReset);
    this.copiedReset = setTimeout(() => this.copiedId.set(null), 2000);
  }
}
