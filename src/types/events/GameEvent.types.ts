

export interface GameEvent<EventType extends string, EventDataType extends {[key: string]: any}>
{
    id: string,
    type: EventType,
    data: EventDataType
    
}