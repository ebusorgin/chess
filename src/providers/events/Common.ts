
export interface EventMessagingInterface<MessageType extends Object> {

    subscribe(listener: (message: MessageType) => Promise<void>): ({ unsubscribe: () => void });

    send(message: MessageType): this;

}