export class CartStore {
  count = $state(0);

  add(): void {
    this.count += 1;
  }
}
