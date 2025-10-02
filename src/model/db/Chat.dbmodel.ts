import { Column, Entity, Index, PrimaryGeneratedColumn } from "typeorm";
import { IChatMember, IChatMessage, IChatRoom } from "../../types/model/Chat.model";
import { BigIntTransformer, BooleanTransformer } from "../helpers/Transformers";

@Entity({ name: 'chat_rooms' })
@Index('IDX_CHATROOM_CREATOR', ['createdBy'])
@Index('IDX_CHATROOM_CREATE_DATETIME', ['createdAt'])
@Index('IDX_CHATROOM_LAST_MESSAGE_DATETIME', ['updatedAt'])
export class DbChatRoom implements IChatRoom {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_CHATROOM_ID'
    })
    id!: number;

    @Column('bigint', BigIntTransformer)
    createdBy!: number;

    @Column('bigint', BigIntTransformer)
    createdAt!: number;

    @Column('bigint', BigIntTransformer)
    updatedAt!: number;

}

@Entity({ name: 'chat_members' })
@Index('IDX_CHATMEMBER_USERID', ['userId'])
@Index('IDX_CHATMEMBER_ROOM_ID', ['roomId'])
@Index('IDX_CHATMEMBER_JOINED_DATETIME', ['joinedAt'])
@Index('IDX_CHATMEMBER_BLOCKED', ['blocked'])
export class DbChatMember implements IChatMember {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_CHATMEMBER_ENTRY_ID'
    })
    id!: number;

    @Column('bigint', BigIntTransformer)
    roomId!: number;

    @Column('bigint', BigIntTransformer)
    userId!: number;

    @Column('bigint', BigIntTransformer)
    joinedAt!: number;

    @Column('bigint', { ...BigIntTransformer, default: 0 })
    lastSeenMessageId!: number

    @Column('int', {...BooleanTransformer, default: 0 })
    blocked!: boolean

}

@Entity({ name: 'chat_messages' })
@Index('IDX_CHAT_MESSAGE_CHATID', ['chatId'])
@Index('IDX_CHAT_MESSAGE_AUTHOR', ['from'])
@Index('IDX_CHAT_MESSAGE_SENT_DATETIME', ['iat'])
export class DbChatMessage implements IChatMessage {

    @PrimaryGeneratedColumn('increment', {
        primaryKeyConstraintName: 'PK_CHAT_MESSAGE_ID'
    })
    id!: number;

    @Column('bigint', BigIntTransformer)
    chatId!: number;

    @Column('bigint', BigIntTransformer)
    from!: number;
    
    @Column('bigint', BigIntTransformer)
    iat!: number;

    @Column('text')
    content!: string;

}