import { ChessEvaluation } from "../../../types/model/Board.model"


export const parseEvalData = (strEval: string) : ChessEvaluation => {

    const pawnsStat = strEval.match(
            /Pawns\s+\|\s*(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        pawnsOut = (pawnsStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        pawns: ChessEvaluation['pawns'] = pawnsOut ? {
            white: { eg: +pawnsOut.weg, mg: +pawnsOut.wmg },
            black: { eg: +pawnsOut.beg, mg: +pawnsOut.bmg }
        } : undefined
        
    const knightsStat = strEval.match(
            /Knights\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        knightsOut = (knightsStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        knights: ChessEvaluation['knights'] = knightsOut ? {
            white: { eg: +knightsOut.weg, mg: +knightsOut.wmg },
            black: { eg: +knightsOut.beg, mg: +knightsOut.bmg }
        } : undefined
        
    const bishopsStat = strEval.match(
            /Bishops\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        bishopsOut = (bishopsStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        bishops: ChessEvaluation['bishops'] = bishopsOut ? {
            white: { eg: +bishopsOut.weg, mg: +bishopsOut.wmg },
            black: { eg: +bishopsOut.beg, mg: +bishopsOut.bmg }
        } : undefined
        
    const rooksStat = strEval.match(
            /Rooks\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        rooksOut = (rooksStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        rooks: ChessEvaluation['rooks'] = rooksOut ? {
            white: { eg: +rooksOut.weg, mg: +rooksOut.wmg },
            black: { eg: +rooksOut.beg, mg: +rooksOut.bmg }
        } : undefined
        
    const queensStat = strEval.match(
            /Queens\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        queensOut = (queensStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        queens: ChessEvaluation['queens'] = queensOut ? {
            white: { eg: +queensOut.weg, mg: +queensOut.wmg },
            black: { eg: +queensOut.beg, mg: +queensOut.bmg }
        } : undefined
        
    const mobStat = strEval.match(
            /Mobility\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        mobOut = (mobStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        mobility: ChessEvaluation['mobility'] = mobOut ? {
            white: { eg: +mobOut.weg, mg: +mobOut.wmg },
            black: { eg: +mobOut.beg, mg: +mobOut.bmg }
        } : undefined
        
    const ksStat = strEval.match(
            /King\s+Safety\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        ksOut = (ksStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        kingsafety: ChessEvaluation['kingsafety'] = ksOut ? {
            white: { eg: +ksOut.weg, mg: +ksOut.wmg },
            black: { eg: +ksOut.beg, mg: +ksOut.bmg }
        } : undefined
        
    const threatsStat = strEval.match(
            /Threats\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        threatOut = (threatsStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        threats: ChessEvaluation['threats'] = threatOut ? {
            white: { eg: +threatOut.weg, mg: +threatOut.wmg },
            black: { eg: +threatOut.beg, mg: +threatOut.bmg }
        } : undefined
        
    const passedStat = strEval.match(
            /Passed\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        passedOut = (passedStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        passed: ChessEvaluation['passed'] = passedOut ? {
            white: { eg: +passedOut.weg, mg: +passedOut.wmg },
            black: { eg: +passedOut.beg, mg: +passedOut.bmg }
        } : undefined
        
    const spaceStat = strEval.match(
            /Space\s+\|\s+(?<wmg>[0-9\.\-]+)\s+(?<weg>[0-9\.\-]+)\s+\|\s+(?<bmg>[0-9\.\-]+)\s+(?<beg>[0-9\.\-]+)/m
        ),
        spaceOut = (spaceStat || { groups: undefined }).groups as { wmg: string, weg: string, bmg: string, beg: string } | undefined,
        space: ChessEvaluation['space'] = spaceOut ? {
            white: { eg: +spaceOut.weg, mg: +spaceOut.wmg },
            black: { eg: +spaceOut.beg, mg: +spaceOut.bmg }
        } : undefined
        
    const totalStat = strEval.match(
            /Total(\s|\||\-)+(?<mg>(\-)?[0-9\.]+)\s+(?<eg>(\-)?[0-9\.]+)/m
        ),
        totalOut = (totalStat || { groups: undefined }).groups as { mg: string, eg: string } | undefined,
        
        classicalTotal = strEval.match(
            /Classical\s+evaluation\s+(?<value>[0-9\.\-\+]+)\s+\((?<side>\w+)\s+side\)/m
        ),
        classicalTotalOut = (classicalTotal || { groups: undefined }).groups as { value: string, side: 'white' | 'black' } | undefined,
        nnueTotal = strEval.match(
            /NNUE\s+evaluation\s+(?<value>[0-9\.\-\+]+)\s+\((?<side>\w+)\s+side\)/m
        ),
        nnueTotalOut = (nnueTotal || { groups: undefined }).groups as { value: string, side: 'white' | 'black' } | undefined,
        finalTotal = strEval.match(
            /Final\s+evaluation(\s|\:)+(?<value>(([0-9\.\-\+]+)|(none)))\s+\((?<side>\w+)(\s+(side))?/m
        ),
        finalTotalOut = (finalTotal || { groups: undefined }).groups as { value: string, side: 'white' | 'black' } | undefined

    if(!finalTotalOut)
        throw new Error('Could not evaluate board with final eval total values; Eval dump:\n'+strEval)
    
    const total : ChessEvaluation['total'] = {
        mg: totalOut ? +totalOut.mg : undefined,
        eg: totalOut ? +totalOut.eg : undefined,
        classical: classicalTotalOut ? { value: +classicalTotalOut.value, side: classicalTotalOut.side } : undefined,
        nnue: nnueTotalOut ? { value: +nnueTotalOut.value, side: nnueTotalOut.side } : undefined,
        final: {
            value: finalTotalOut.value != 'none' ? +finalTotalOut.value : 'none',
            side: finalTotalOut.value != 'none' ? finalTotalOut.side : undefined
        }
    }

    return { pawns, knights, bishops, rooks, queens, mobility, kingsafety, threats, passed, space, total }

}