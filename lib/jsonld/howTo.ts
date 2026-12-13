import { CreativeWork } from "./creativeWork";
import { ListItem } from "./listItem";
import type { Text } from "./types";

export class HowToStep extends ListItem {
    protected type: string = "HowToStep"

    text(text: Text): this {
        this.setData("text", text)
        return this
    }
}

export class HowTo extends CreativeWork {
    protected type: string = "HowTo"

    step(steps: HowToStep[]): this {
        this.setData("step", steps)
        return this
    }
}
