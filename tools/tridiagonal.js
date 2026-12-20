// OXITRI 52900..52bcb. All eleven arguments are passed by reference.
// Preserve in-place coefficient updates as well as the separate output.
function OXITRI(){
  const a=esp/4;
  solveOxideSystem(I[eax/4],F[edx/4],ebx/4,ecx/4,I[a+1]/4,I[a+2]/4,
    I[I[a+3]/4],I[I[a+4]/4],I[a+5]/4,F[I[a+6]/4],I[a+7]/4,0x84bf0/4,F);
  esp+=32;
}
function solveOxideSystem(n,boundary,input,lower,upper,diag,implicit,addSource,
                           source,weight,output,rhs,values){
  const last=n-1, f=Math.fround;
  values[upper+last]=0;
  values[lower]=0;
  if(implicit){
    for(let j=0;j<n;j++){
      values[lower+j]*=2;
      values[diag+j]*=2;
      values[upper+j]*=2;
    }
    values[rhs]=boundary+values[input];
    for(let j=1;j<n;j++)values[rhs+j]=values[input+j];
  }else{
    values[rhs]=values[input]-values[diag]*values[input]+values[upper]*values[input+1]+boundary;
    for(let j=1;j<last;j++){
      values[rhs+j]=values[lower+j]*values[input+j-1]+values[input+j]-
        values[diag+j]*values[input+j]+values[upper+j]*values[input+j+1];
    }
    values[rhs+last]=values[lower+last]*values[input+last-1]+values[input+last]-
      values[diag+last]*values[input+last];
  }
  if(addSource)for(let j=0;j<n;j++)values[rhs+j]=weight*values[source+j]+values[rhs+j];

  // 52b2b stores a rounded copy while the unrounded x87 quotient remains
  // live for the RHS. Only the diagonal update reloads the REAL*4 copy.
  let pivot=f(1+values[diag]);
  for(let j=1;j<n;j++){
    const factor=values[lower+j]/pivot;
    values[rhs+j]=factor*values[rhs+j-1]+values[rhs+j];
    values[diag+j]-=f(factor)*values[upper+j-1];
    pivot=f(1+values[diag+j]);
  }
  values[output+last]=values[rhs+last]/pivot;
  for(let j=last-1;j>=0;j--){
    values[output+j]=(values[upper+j]*values[output+j+1]+values[rhs+j])/(1+values[diag+j]);
  }
}