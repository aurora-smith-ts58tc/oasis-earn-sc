import BigNumber from 'bignumber.js'
import * as ethers from 'ethers'

import { RiskRatio } from '../..'
import ajnaProxyActionsAbi from '../../abi/ajna/ajnaProxyActions.json'
import { AjnaPosition } from '../../types/ajna'
import { Strategy } from '../../types/common'
import * as views from '../../views'
import { Dependencies, DepositBorrowArgs } from './depositBorrow'

type OpenArgs = DepositBorrowArgs

export async function open(
  args: OpenArgs,
  dependencies: Dependencies,
): Promise<Strategy<AjnaPosition>> {
  const position = await views.ajna.getPosition(
    {
      proxyAddress: args.dpmProxyAddress,
      poolAddress: args.poolAddress,
    },
    {
      poolInfoAddress: dependencies.poolInfoAddress,
      provider: dependencies.provider,
    },
  )

  if (position.collateralAmount.gt(0)) {
    throw new Error('Position already exists')
  }

  // const iPosition = new Position(
  //   { amount: position.debtAmount, precision: args.debtTokenPrecision, symbol: 'NONE' },
  //   { amount: position.collateralAmount, precision: args.collateralTokenPrecision, symbol: 'NONE' },
  //   new BigNumber(1),
  //   {
  //     dustLimit: new BigNumber(0),
  //     liquidationThreshold: new BigNumber(100),
  //     maxLoanToValue: new BigNumber(100),
  //   },
  // )

  const isDepositingEth =
    position.pool.collateralToken.toLowerCase() === dependencies.WETH.toLowerCase()

  const apa = new ethers.Contract(
    dependencies.ajnaProxyActions,
    ajnaProxyActionsAbi,
    dependencies.provider,
  )

  const data = apa.interface.encodeFunctionData('openPosition', [
    args.poolAddress,
    ethers.utils.parseUnits(args.quoteAmount.toString(), args.quoteTokenPrecision).toString(),
    ethers.utils
      .parseUnits(args.collateralAmount.toString(), args.collateralTokenPrecision)
      .toString(),
    args.price.toString(),
  ])

  return {
    simulation: {
      swaps: [],
      targetPosition: {
        pool: position.pool,
        liquidationPrice: new BigNumber(0),
        owner: args.dpmProxyAddress,
        collateralAmount: args.collateralAmount,
        debtAmount: args.quoteAmount,
        riskRatio: new RiskRatio(new BigNumber(0), RiskRatio.TYPE.COL_RATIO),
      },
    },
    tx: {
      to: dependencies.ajnaProxyActions,
      data,
      value: isDepositingEth
        ? ethers.utils.parseUnits(args.collateralAmount.toString(), 18).toString()
        : '0',
    },
  }
}
