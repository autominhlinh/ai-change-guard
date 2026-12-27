// One shared synthetic task for the browser, editor and command line.
export function sample(overlap=false){
  const draft='const draft = "mine"\nconst route = "/checkout"\nconst currency = "USD"\nconst label = "Pay"\nconst shipping = 5\nconst tax = 0.06\n'
  const sealed=draft.replace('/checkout','/pay').replace('"Pay"','"Pay now"')
  const current=sealed.replace('0.06','0.08').replace('/pay',overlap?'/cart':'/pay')
  const goal=draft.replace('"Pay"','"Pay now"').replace('0.06','0.08')
  const config=[4,8,9].map(n=>'const size = '+n+'\n')
  return {draft,sealed,current,goal,config}
}
