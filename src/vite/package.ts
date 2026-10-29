import { VuepoParser } from '../parse';

export class VuepoPackage {
  public parser: VuepoParser;

  constructor(
    public packageName: string,
    public locales: string[],
    public localeDir: string,
    public cwd: string,
  ) {
    this.parser = new VuepoParser(locales, localeDir, cwd);
  }
}
