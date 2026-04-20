export type ChordCollectionShape = {
  positions: string[];
  fingerings?: string[][];
};

export type ChordCollectionJson = Record<string, ChordCollectionShape[]>;

