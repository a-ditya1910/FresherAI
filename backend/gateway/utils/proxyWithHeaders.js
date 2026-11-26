import proxy from "express-http-proxy"



export const proxyWithHeaders =(serviceUrl)=>{
    return proxy(
        serviceUrl,
        {
          proxyReqOptDecorator:(proxyReqOpts, srcReq) =>{
            proxyReqOpts.headers["x-internal-secret"]=process.env.INTERNAL_SECRET
            if(srcReq.user){
                proxyReqOpts.headers["x-user-id"]=srcReq.user.userId
            }
            return proxyReqOpts

          } 
        }

    )
}