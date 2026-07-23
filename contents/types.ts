export interface ExtractedStyles {
  selector: string;
  elements: ElementStyles[];
}

export interface ElementStyles {
  tag: string;
  className: string;
  styles: Record<string, string>;
  index: number;
}
